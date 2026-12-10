import { genreName } from '@/data/genres'
import type { MovieDetails, TasteChip, TasteProfileSummary, TasteSignal, Who } from '@/lib/types'
import { clamp, normalizeText, regionName } from '@/lib/utils'
import { featuresOf, type Features } from './features'
import { saturate } from './similarity'
import type { Weights } from './weights'

/**
 * PERFIL DE GOSTO (usado pelo algoritmo casal-v1)
 *
 * Cada pessoa do casal manda "sinais" sobre filmes — corações, "quero ver", votos
 * do Match — com intensidade de -1 (detestou) a 1 (amou). Aqui os sinais viram um
 * perfil: quanto de cada TRAÇO (gênero, tema, estilo, país, idioma, direção, década)
 * aparece no que a pessoa curtiu e no que não curtiu.
 *
 * Tudo continua explicável: o perfil vira "chips" (Romance, viagem no tempo, Anos 2010…)
 * e cada recomendação aponta o filme avaliado mais parecido (o "vizinho").
 */

/** Máximo de sinais por pessoa (o cliente manda os mais fortes/recentes primeiro). */
export const MAX_SIGNALS = 40

/** Quanto um "não curti" pesa contra um "curti" no saldo de cada traço. */
const NEG_FACTOR = 0.8

/**
 * Traço de um filme, com prefixo do tipo:
 * g: gênero · t: tema · s: estilo · c: país · l: idioma · d: direção · e: década
 */
export type TraitKey = string

/** Traços comuns demais (quase todo filme tem) valem menos. */
const COMMON_TRAITS: Record<TraitKey, number> = { 'c:US': 0.5, 'l:en': 0.5 }

/** Limpa os sinais: id inteiro > 0, peso finito em [-1, 1] e diferente de 0, sem repetir
 * filme (fica o sinal mais forte; no empate, o primeiro) e no máximo `max` sinais. */
export function cleanSignals(list: readonly TasteSignal[] | undefined, max = MAX_SIGNALS): TasteSignal[] {
  const byId = new Map<number, TasteSignal>()
  for (const s of list ?? []) {
    if (!s || !Number.isInteger(s.id) || s.id <= 0) continue
    if (!Number.isFinite(s.w) || s.w === 0 || Math.abs(s.w) > 1) continue
    const prev = byId.get(s.id)
    if (!prev || Math.abs(s.w) > Math.abs(prev.w)) byId.set(s.id, { id: s.id, w: s.w })
  }
  return [...byId.values()].slice(0, max)
}

export function decadeOf(year: number): number {
  return Math.floor(year / 10) * 10
}

export function decadeLabel(decade: number): string {
  return decade >= 2000 ? `Anos ${decade}` : `Anos ${String(decade).slice(2)}`
}

/** Traços de um filme → intensidade (tags valem o peso da tag: 0,4 genérica · 1 · 1,3 estilo). */
export function traitsOf(f: Features): Map<TraitKey, number> {
  const m = new Map<TraitKey, number>()
  for (const g of f.genres) m.set(`g:${g}`, 1)
  for (const [id, w] of f.tags) m.set(`t:${id}`, w)
  for (const [id, w] of f.style) m.set(`s:${id}`, w)
  for (const c of f.countries) m.set(`c:${c}`, 1)
  if (f.language) m.set(`l:${f.language}`, 1)
  for (const id of f.directors.keys()) m.set(`d:${id}`, 1)
  if (f.year) m.set(`e:${decadeOf(f.year)}`, 1)
  return m
}

/** Um filme avaliado pela pessoa (já com detalhes). */
export interface Seed {
  id: number
  /** Intensidade do sinal (-1 … 1). */
  w: number
  details: MovieDetails
  features: Features
}

export function toSeed(signal: TasteSignal, details: MovieDetails): Seed {
  return { id: signal.id, w: signal.w, details, features: featuresOf(details) }
}

export interface TasteProfile {
  who: Who
  /** Quantos sinais válidos a pessoa mandou (inclusive os que não detalhamos). */
  signals: number
  /** Filmes curtidos (w > 0), mais fortes primeiro. */
  liked: Seed[]
  /** Filmes não curtidos (w < 0), mais fortes primeiro. */
  disliked: Seed[]
  /** Parcela da "massa" dos curtidos que tem cada traço (0–1; tags de estilo podem passar um pouco de 1). */
  pos: Map<TraitKey, number>
  /** O mesmo, para os não curtidos. */
  neg: Map<TraitKey, number>
  /** Saldo de cada traço: pos − 0,8 × neg (o neg proporcional à quantidade de "não curti"). É o que conta no encaixe. */
  net: Map<TraitKey, number>
  /** Em quantos filmes curtidos cada traço aparece. */
  likedCount: Map<TraitKey, number>
  /** Em quantos filmes não curtidos cada traço aparece. */
  dislikedCount: Map<TraitKey, number>
  labels: Map<TraitKey, string>
  /** Duração média (ponderada) do que curtiu. */
  runtime: number | null
}

function shares(seeds: Seed[]): { share: Map<TraitKey, number>; count: Map<TraitKey, number>; mass: number } {
  const share = new Map<TraitKey, number>()
  const count = new Map<TraitKey, number>()
  let mass = 0
  for (const s of seeds) {
    const w = Math.abs(s.w)
    mass += w
    for (const [k, x] of traitsOf(s.features)) {
      share.set(k, (share.get(k) ?? 0) + w * x)
      count.set(k, (count.get(k) ?? 0) + 1)
    }
  }
  if (mass > 0) for (const [k, v] of share) share.set(k, v / mass)
  return { share, count, mass }
}

export function buildProfile(who: Who, seeds: Seed[], signals: number): TasteProfile {
  // sort é estável: no empate, vale a ordem do cliente (mais recentes primeiro).
  const liked = seeds.filter((s) => s.w > 0).sort((a, b) => b.w - a.w)
  const disliked = seeds.filter((s) => s.w < 0).sort((a, b) => a.w - b.w)
  const { share: pos, count: likedCount, mass: likedMass } = shares(liked)
  const { share: neg, count: dislikedCount, mass: dislikedMass } = shares(disliked)

  // Um "não curti" no meio de muitos "curti" não deve apagar um gosto inteiro (ex.: não curtir
  // Titanic não quer dizer não gostar de romance): o lado negativo pesa conforme a quantidade
  // de "não curti" em relação aos "curti".
  const negScale = likedMass > 0 ? Math.min(1, dislikedMass / likedMass) : 1
  const net = new Map<TraitKey, number>()
  for (const k of new Set([...pos.keys(), ...neg.keys()])) {
    net.set(k, (pos.get(k) ?? 0) - NEG_FACTOR * negScale * (neg.get(k) ?? 0))
  }

  const labels = new Map<TraitKey, string>()
  for (const s of [...liked, ...disliked]) {
    const f = s.features
    for (const g of f.genres) labels.set(`g:${g}`, genreName(g))
    for (const [id, name] of f.tagNames) {
      labels.set(`t:${id}`, name)
      labels.set(`s:${id}`, name)
    }
    for (const c of f.countries) labels.set(`c:${c}`, regionName(c))
    for (const [id, name] of f.directors) labels.set(`d:${id}`, `Direção de ${name}`)
    if (f.year) labels.set(`e:${decadeOf(f.year)}`, decadeLabel(decadeOf(f.year)))
  }

  let rtSum = 0
  let rtW = 0
  for (const s of liked) {
    if (s.features.runtime) {
      rtSum += s.w * s.features.runtime
      rtW += s.w
    }
  }

  return {
    who,
    signals,
    liked,
    disliked,
    pos,
    neg,
    net,
    likedCount,
    dislikedCount,
    labels,
    runtime: rtW ? rtSum / rtW : null,
  }
}

/** Saldo de um tema/estilo (a mesma tag pode estar classificada como tema ou estilo). */
export function tagNet(p: TasteProfile, id: string): number {
  return p.net.get(`t:${id}`) ?? p.net.get(`s:${id}`) ?? 0
}

export interface FitParts {
  genres: number
  tags: number
  era: number
  origin: number
  runtime: number
}

/**
 * ENCAIXE NO PERFIL (−1 a 1): o quanto os traços do filme batem com o que a pessoa
 * costuma curtir, somando todos os filmes avaliados (e não só o mais parecido).
 * Traços do que a pessoa não curtiu entram com sinal negativo.
 */
export function profileFit(f: Features, p: TasteProfile, w: Weights): { fit: number; parts: FitParts } {
  const net = (k: TraitKey) => (p.net.get(k) ?? 0) * (COMMON_TRAITS[k] ?? 1)

  // Gêneros: média do saldo dos gêneros do filme.
  const gs = [...f.genres]
  const genres = gs.length ? clamp(gs.reduce((s, g) => s + net(`g:${g}`), 0) / gs.length, -1, 1) : 0

  // Temas e estilo: soma dos saldos (× peso da tag), com saturação — 2 ou 3 temas queridos já valem muito.
  let t = 0
  for (const [id, tw] of f.tags) t += tagNet(p, id) * tw
  for (const [id, tw] of f.style) t += tagNet(p, id) * tw * 1.15
  const tags = t >= 0 ? saturate(t, 0.9) : -saturate(-t, 0.9)

  // Época: proximidade (ponderada) com os anos dos filmes curtidos; desconta décadas "não curtidas".
  let era = 0.5
  if (f.year && p.liked.length) {
    let s = 0
    let tw = 0
    for (const seed of p.liked) {
      if (!seed.features.year) continue
      s += seed.w * Math.exp(-Math.abs(f.year - seed.features.year) / 12)
      tw += seed.w
    }
    if (tw) era = s / tw
    era -= 0.5 * NEG_FACTOR * (p.neg.get(`e:${decadeOf(f.year)}`) ?? 0)
  }

  // Origem: país (o melhor deles numa coprodução) e idioma original.
  const countryValues = [...f.countries].map((c) => net(`c:${c}`))
  const country = countryValues.length
    ? countryValues.some((v) => v > 0)
      ? Math.max(...countryValues)
      : Math.min(...countryValues)
    : 0
  const language = f.language ? net(`l:${f.language}`) : 0
  const origin = clamp(0.6 * country + 0.4 * language, -1, 1)

  const runtime = p.runtime && f.runtime ? Math.exp(-Math.abs(f.runtime - p.runtime) / 40) : 0.5

  const wt = w.tags + w.style
  const total = w.genres + wt + w.era + w.origin + w.runtime || 1
  const fit = (w.genres * genres + wt * tags + w.era * era + w.origin * origin + w.runtime * runtime) / total
  return { fit: clamp(fit, -1, 1), parts: { genres, tags, era: clamp(era, -1, 1), origin, runtime } }
}

/* --------------------------------- Chips --------------------------------- */

const KIND_OF: Record<string, TasteChip['kind'] | undefined> = {
  g: 'genre',
  t: 'tag',
  s: 'style',
  c: 'country',
  e: 'era',
  d: 'people',
}

/** Na hora de escolher os chips, alguns tipos dizem mais sobre o gosto que outros. */
const KIND_BOOST: Record<TasteChip['kind'], number> = {
  style: 1.15,
  people: 1.1,
  tag: 1,
  country: 1,
  genre: 0.9,
  era: 0.6,
}

/** Mínimo de saldo para um traço contar como "curte". */
const LIKE_MIN: Record<TasteChip['kind'], number> = {
  genre: 0.3,
  tag: 0.2,
  style: 0.2,
  country: 0.25,
  era: 0.4,
  people: 0.25,
}

function kindOf(k: TraitKey): TasteChip['kind'] | undefined {
  return KIND_OF[k.slice(0, k.indexOf(':'))]
}

/** A pessoa curte este traço? (saldo acima do mínimo do tipo) */
export function likesTrait(p: TasteProfile, k: TraitKey): boolean {
  const kind = kindOf(k)
  if (!kind) return false
  const v = kind === 'tag' || kind === 'style' ? tagNet(p, k.slice(2)) : (p.net.get(k) ?? 0)
  return v >= LIKE_MIN[kind]
}

/** Traços que a pessoa curte → força (0–1). Com 3+ filmes curtidos, exige o traço em 2 deles. */
export function likedTraits(p: TasteProfile): Map<TraitKey, number> {
  const out = new Map<TraitKey, number>()
  const n = p.liked.length
  for (const [k, v] of p.net) {
    const kind = kindOf(k)
    if (!kind || k === 'c:US') continue
    if (v < LIKE_MIN[kind]) continue
    if (n >= 3 && (p.likedCount.get(k) ?? 0) < 2) continue
    out.set(k, Math.min(1, v))
  }
  return out
}

/** Traços com saldo negativo (aparecem no que a pessoa NÃO curtiu, quase nada no que curtiu) → força (0–1). */
export function dislikedTraits(p: TasteProfile): Map<TraitKey, number> {
  const out = new Map<TraitKey, number>()
  const n = p.disliked.length
  for (const k of p.neg.keys()) {
    const kind = kindOf(k)
    if (!kind || k === 'c:US' || kind === 'era') continue
    const score = -(p.net.get(k) ?? 0)
    if (score < 0.3) continue
    if (n >= 3 && (p.dislikedCount.get(k) ?? 0) < 2) continue
    out.set(k, Math.min(1, score))
  }
  return out
}

const round2 = (x: number) => Math.round(x * 100) / 100

/**
 * Transforma traços em chips (mais fortes primeiro, sem rótulos repetidos).
 * `minGenres` garante os gêneros mais fortes na lista — são os traços mais fáceis de entender.
 */
export function toChips(
  traits: Map<TraitKey, number>,
  labels: Map<TraitKey, string>,
  max: number,
  minGenres = 0,
): TasteChip[] {
  type Item = { kind: TasteChip['kind']; label: string; v: number; rank: number }
  const ranked = [...traits]
    .map(([k, v]) => ({ kind: kindOf(k), label: labels.get(k), v }))
    .filter((x): x is Omit<Item, 'rank'> => Boolean(x.kind && x.label))
    .map((x) => ({ ...x, rank: x.v * KIND_BOOST[x.kind] }))
    .sort((a, b) => b.rank - a.rank)
  const seen = new Set<string>()
  const unique = ranked.filter((x) => {
    const key = normalizeText(x.label)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const genres = unique.filter((x) => x.kind === 'genre').slice(0, minGenres)
  const rest = unique.filter((x) => !genres.includes(x)).slice(0, Math.max(0, max - genres.length))
  return [...genres, ...rest]
    .sort((a, b) => b.rank - a.rank)
    .map((x) => ({ label: x.label, kind: x.kind, weight: round2(clamp(x.v)) }))
}

export function summarizeProfile(p: TasteProfile): TasteProfileSummary {
  return {
    who: p.who,
    signals: p.signals,
    likes: toChips(likedTraits(p), p.labels, 8, 2),
    dislikes: toChips(dislikedTraits(p), p.labels, 4),
  }
}

/** O que as duas pessoas curtem (força = a menor das duas). */
export function sharedChips(a: TasteProfile, b: TasteProfile, max = 8): TasteChip[] {
  if (!a.liked.length || !b.liked.length) return []
  const la = likedTraits(a)
  const lb = likedTraits(b)
  const shared = new Map<TraitKey, number>()
  for (const [k, v] of la) {
    const v2 = lb.get(k)
    if (v2 !== undefined) shared.set(k, Math.min(v, v2))
  }
  return toChips(shared, new Map([...b.labels, ...a.labels]), max, 1)
}

/** IDs dos traços mais fortes de um tipo (para guiar as buscas de candidatos). */
export function topTraitIds(p: TasteProfile, prefixes: string[], n: number, min = 0.2): string[] {
  return [...p.net]
    .filter(([k, v]) => prefixes.includes(k.slice(0, k.indexOf(':'))) && v >= min && k !== 'c:US' && k !== 'l:en')
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k]) => k.slice(k.indexOf(':') + 1))
}
