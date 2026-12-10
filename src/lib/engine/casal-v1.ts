import { GENRES, genreName } from '@/data/genres'
import type { DiscoverFilters } from '@/lib/filters'
import type { MovieSource } from '@/lib/sources/types'
import type {
  CardMovie,
  CoupleResult,
  CoupleScored,
  MovieDetails,
  Movie,
  Paged,
  PersonFit,
  Reason,
  ReasonKind,
  ReasonSide,
  TasteSignal,
  Who,
} from '@/lib/types'
import { clamp, regionName, toMatchPercent, uniq } from '@/lib/utils'
import { gatherCandidates, type Candidate } from './candidates'
import { diversify } from './diversity'
import { shortTitle } from './explain'
import { featuresOf, type Features } from './features'
import { heuristicV0 } from './heuristic-v0'
import { compare, dice, qualityOf, weightedGeometricMean } from './similarity'
import {
  buildProfile,
  cleanSignals,
  decadeLabel,
  decadeOf,
  likesTrait,
  profileFit,
  sharedChips,
  summarizeProfile,
  tagNet,
  toSeed,
  topTraitIds,
  type Seed,
  type TasteProfile,
} from './taste'
import type { CoupleOptions, CoupleTastes, RecommendationEngine } from './types'
import { DEFAULT_WEIGHTS, type Weights } from './weights'

/**
 * ALGORITMO "CASAL v1" — aprende o gosto de cada pessoa e cruza os dois gostos.
 *
 * 1. Sinais: cada pessoa manda filmes com intensidade (-1 … 1): corações, "quero ver",
 *    votos do Match. Detalhamos os mais fortes (até 9 curtidos + 3 não curtidos por pessoa).
 * 2. Perfil (taste.ts): quanto de cada traço (gênero, tema, estilo, país, direção, década)
 *    aparece no que a pessoa curtiu e no que não curtiu.
 * 3. Candidatos: os de sempre (candidates.ts) a partir do filme mais amado de cada pessoa,
 *    mais recomendações dos outros favoritos e buscas guiadas pelo perfil (o gênero
 *    favorito de cada pessoa combinado; temas e países que as duas pessoas curtem).
 * 4. Afinidade de cada pessoa com um candidato =
 *      62% "vizinhos" (semelhança com os filmes que a pessoa curtiu, pesada pela intensidade)
 *    + 38% encaixe no perfil
 *    − penalidade se lembrar muito um filme que a pessoa não curtiu.
 * 5. Casal = MÉDIA GEOMÉTRICA das duas afinidades (só sobe o que agrada aos dois).
 *    Se só uma pessoa tem dados, usamos a afinidade dessa pessoa com desconto ("partida a frio").
 * 6. Nota final = mistura com a qualidade (nota do público) + bônus do que as duas pessoas curtem;
 *    depois filtro de streamings, diversidade (MMR) e explicações com os nomes.
 */

const SEEDS_LIKED = 9
const SEEDS_DISLIKED = 3
/** Por pessoa, além do filme principal: recomendações dos próximos favoritos. */
const EXTRA_REC_SEEDS = 3
const DETAIL_BUDGET = 40
const PROVIDER_BUDGET = 12
const MIN_INSIDE_PROVIDERS = 8
/** Afinidade = NEIGHBOR_SHARE × vizinhos + (1 − NEIGHBOR_SHARE) × encaixe − penalidade. */
const NEIGHBOR_SHARE = 0.62
/** Acima desta semelhança com um filme não curtido, começa a penalidade. */
const DISLIKE_THRESHOLD = 0.38
/** Partida a frio (só uma pessoa com dados): desconto na nota. */
const SINGLE_DISCOUNT = 0.9
/** Semelhança mínima para dizer "vai lembrar de X". */
const NEIGHBOR_MIN = 0.4
const MAX_REASONS = 7

const WHO: Who[] = ['a', 'b']
const sideOfWho = (who: Who): ReasonSide => (who === 'a' ? 0 : 1)
const round3 = (x: number) => Math.round(x * 1000) / 1000

/* ------------------------------- Candidatos ------------------------------- */

interface GatherOpts {
  providers?: number[]
  onlyProviders: boolean
  exclude: Set<number>
}

async function gatherCoupleCandidates(
  source: MovieSource,
  profiles: Record<Who, TasteProfile>,
  active: Who[],
  opts: GatherOpts,
): Promise<Map<number, Candidate>> {
  // Referências principais: o filme mais forte de cada pessoa
  // (gatherCandidates cruza gêneros e temas de refs[0] × refs[1]).
  const refs: Seed[] = []
  const pushRef = (s?: Seed) => {
    if (s && !refs.some((r) => r.id === s.id)) refs.push(s)
  }
  for (const who of active) pushRef(profiles[who].liked[0])
  for (const who of active) if (refs.length < 2) pushRef(profiles[who].liked.find((s) => !refs.some((r) => r.id === s.id)))

  const pool = await gatherCandidates(
    source,
    refs.map((s) => s.details),
    refs.map((s) => s.features),
    opts,
  )

  const tasks: Promise<void>[] = []
  const add = (list: Movie[], signal: string) => {
    for (const m of list) {
      if (opts.exclude.has(m.id)) continue
      let c = pool.get(m.id)
      if (!c) {
        c = { movie: m, signals: new Set() }
        pool.set(m.id, c)
      }
      c.signals.add(signal)
    }
  }
  const run = (promise: Promise<Movie[] | Paged<Movie>>, onDone: (list: Movie[]) => void, label: string) => {
    tasks.push(
      promise
        .then((r) => onDone(Array.isArray(r) ? r : r.results))
        .catch((err) => console.warn(`[casal-v1] ${label} falhou:`, err instanceof Error ? err.message : err)),
    )
  }
  const discover = (f: DiscoverFilters, signal: string) => run(source.discover(f), (l) => add(l, signal), signal)

  // Recomendações dos próximos favoritos de cada pessoa (no TMDB já vêm junto com os detalhes).
  for (const who of active) {
    const extra = profiles[who].liked.filter((s) => !refs.some((r) => r.id === s.id)).slice(0, EXTRA_REC_SEEDS)
    for (const s of extra) {
      if (s.details.recommendations?.length) add(s.details.recommendations, `rec:${s.id}`)
      else run(source.recommendations(s.id, 1), (l) => add(l, `rec:${s.id}`), `rec:${s.id}`)
    }
  }

  // Buscas guiadas pelo perfil.
  const genresOf = (who: Who, n: number) => topTraitIds(profiles[who], ['g'], n, 0.3).map(Number)
  if (active.length === 2) {
    const [ga] = genresOf('a', 1)
    const [gb] = genresOf('b', 1)
    if (ga && gb && ga !== gb) discover({ genres: [ga, gb], genreMode: 'and', sort: 'votos', minVotes: 150 }, 'taste:genres')
    else if (ga || gb) discover({ genres: [ga || gb], sort: 'avaliacao', minVotes: 300 }, 'taste:genres')

    const tagsA = new Set(topTraitIds(profiles.a, ['t', 's'], 12, 0.15))
    const sharedTags = topTraitIds(profiles.b, ['t', 's'], 12, 0.15).filter((id) => tagsA.has(id)).slice(0, 4)
    if (sharedTags.length) discover({ tags: sharedTags, sort: 'votos', minVotes: 60 }, 'taste:tags')

    const countriesA = new Set(topTraitIds(profiles.a, ['c'], 3, 0.25))
    const sharedCountry = topTraitIds(profiles.b, ['c'], 3, 0.25).find((c) => countriesA.has(c))
    if (sharedCountry) discover({ countries: [sharedCountry], sort: 'avaliacao', minVotes: 80 }, 'taste:origin')
  } else {
    const p = profiles[active[0]]
    const gs = genresOf(active[0], 2)
    if (gs.length) discover({ genres: gs, genreMode: 'and', sort: 'votos', minVotes: 150 }, 'taste:genres')
    const tags = topTraitIds(p, ['t', 's'], 4, 0.2)
    if (tags.length) discover({ tags, sort: 'votos', minVotes: 60 }, 'taste:tags')
  }

  // Direção que a pessoa curte em 2+ filmes (além das referências principais).
  for (const who of active) {
    const p = profiles[who]
    const [dir] = topTraitIds(p, ['d'], 3, 0.25)
      .map(Number)
      .filter((id) => (p.likedCount.get(`d:${id}`) ?? 0) >= 2 && !refs.some((r) => r.features.directors.has(id)))
    if (!dir) continue
    const seedIds = p.liked.filter((s) => s.features.directors.has(dir)).map((s) => s.id)
    run(
      source.discover({ people: [dir], sort: 'votos', minVotes: 80 }),
      (l) => seedIds.forEach((id) => add(l, `dir:${id}`)),
      `dir:${dir}`,
    )
  }

  // Garante opções no gosto do casal DENTRO dos streamings.
  if (opts.onlyProviders && opts.providers?.length) {
    const gs = uniq(active.flatMap((who) => genresOf(who, 1)))
    if (gs.length) discover({ genres: gs, genreMode: 'or', providers: opts.providers, sort: 'votos', minVotes: 100 }, 'prov')
  }

  await Promise.all(tasks)
  return pool
}

/** Afinidade barata (só com o resumo) para decidir quem merece ser detalhado. */
function cheapAffinity(c: Candidate, f: Features, p: TasteProfile): number {
  let best = 0
  for (const s of p.liked) {
    const r = s.features
    const g = dice(f.genres, r.genres)
    const era = f.year && r.year ? Math.exp(-Math.abs(f.year - r.year) / 12) : 0.5
    const lang = f.language && f.language === r.language ? 1 : 0
    let x = 0.55 * g + 0.2 * era + 0.1 * lang
    if (c.signals.has(`rec:${s.id}`)) x += 0.22
    if (c.signals.has(`sim:${s.id}`)) x += 0.08
    if (c.signals.has(`dir:${s.id}`)) x += 0.15
    best = Math.max(best, x * (0.55 + 0.45 * s.w))
  }
  return best
}

function preScore(c: Candidate, profiles: Record<Who, TasteProfile>, active: Who[]): number {
  const f = featuresOf(c.movie)
  const vals = active.map((who) => cheapAffinity(c, f, profiles[who]))
  let s = vals.length === 2 ? weightedGeometricMean(vals, [0.5, 0.5]) : vals[0] * SINGLE_DISCOUNT
  const sigs = [...c.signals]
  if (sigs.some((x) => x.startsWith('taste:'))) s += 0.08
  if (sigs.some((x) => x.startsWith('tag:'))) s += 0.05
  return s + 0.15 * qualityOf(c.movie)
}

/* -------------------------------- Pontuação -------------------------------- */

interface Neighbor {
  seed: Seed
  /** Semelhança (0–1) com o filme avaliado, já com os sinais externos. */
  sim: number
  /** Só a parte de conteúdo (gênero, temas, estilo…), sem o "quem viu X também viu". */
  content: number
  /** Semelhança × intensidade do sinal. */
  v: number
}

interface PersonEval {
  /** Afinidade final 0–1 (0 quando a pessoa ainda não curtiu nada). */
  aff: number
  neighbors: number
  fit: number
  /** Penalidade por lembrar um filme que a pessoa não curtiu. */
  pen: number
  /** Todos os filmes curtidos, do mais parecido (semelhança × intensidade) ao menos. */
  all: Neighbor[]
  best?: Neighbor
  worst?: Neighbor & { penalty: number }
}

function evaluate(f: Features, signals: Set<string>, p: TasteProfile, w: Weights): PersonEval {
  const sims: Neighbor[] = p.liked
    .map((seed) => {
      const { similarity: sim, parts } = compare(f, seed.features, signals, w)
      return { seed, sim, content: sim - parts.signals, v: sim * (0.55 + 0.45 * seed.w) }
    })
    .sort((x, y) => y.v - x.v)
  const top = sims.slice(0, 3)
  const neighbors = top.length ? 0.7 * top[0].v + (0.3 * top.reduce((s, x) => s + x.v, 0)) / top.length : 0
  const { fit } = profileFit(f, p, w)

  let pen = 0
  let worst: PersonEval['worst']
  for (const seed of p.disliked) {
    const { similarity: sim, parts } = compare(f, seed.features, signals, w)
    const penalty = Math.abs(seed.w) * Math.max(0, sim - DISLIKE_THRESHOLD) * 0.9
    if (penalty > pen) {
      pen = penalty
      worst = { seed, sim, content: sim - parts.signals, v: sim * Math.abs(seed.w), penalty }
    }
  }

  const aff = p.liked.length ? clamp(NEIGHBOR_SHARE * neighbors + (1 - NEIGHBOR_SHARE) * fit - pen) : 0
  return { aff, neighbors, fit, pen, all: sims, best: top[0], worst }
}

/** Bônus quando o filme tem traços que OS DOIS curtem. */
function sharedBonus(f: Features, a: TasteProfile, b: TasteProfile): number {
  let bonus = 0
  for (const g of f.genres) if (likesTrait(a, `g:${g}`) && likesTrait(b, `g:${g}`)) bonus += 0.02
  for (const id of [...f.tags.keys(), ...f.style.keys()]) {
    if (tagNet(a, id) >= 0.2 && tagNet(b, id) >= 0.2) bonus += 0.03
  }
  return Math.min(bonus, 0.08)
}

function inProviders(d: MovieDetails, providers: Set<number>): boolean {
  if (!providers.size) return true
  const w = d.watch
  if (!w) return false
  return [...w.flatrate, ...w.free, ...w.ads].some((p) => providers.has(p.id))
}

function toCard(d: MovieDetails): CardMovie {
  return {
    id: d.id,
    source: d.source,
    title: d.title,
    originalTitle: d.originalTitle,
    year: d.year,
    releaseDate: d.releaseDate,
    overview: d.overview,
    posterPath: d.posterPath,
    backdropPath: d.backdropPath,
    genreIds: d.genreIds,
    rating: d.rating,
    voteCount: d.voteCount,
    popularity: d.popularity,
    originalLanguage: d.originalLanguage,
    runtime: d.runtime,
    countries: d.countries,
    tags: d.tags.slice(0, 10),
    watch: d.watch,
    genres: d.genres,
  }
}

/* ------------------------------- Explicações ------------------------------- */

const KIND_PRIORITY: Record<ReasonKind, number> = {
  signal: 0,
  style: 1,
  tag: 2,
  people: 3,
  genre: 4,
  origin: 5,
  era: 6,
  quality: 7,
  filter: 8,
}

type Ranked = Reason & { weight: number }

/**
 * O filme curtido que o candidato "lembra" de verdade: o mais parecido no CONTEÚDO (não só nos
 * sinais de "quem viu também viu"), com uma leve preferência pelos sinais mais fortes.
 */
function validNeighbor(e: PersonEval | undefined): Neighbor | undefined {
  let best: Neighbor | undefined
  let bestValue = -1
  for (const n of e?.all ?? []) {
    if (n.content < NEIGHBOR_MIN) continue
    const value = n.content * (0.75 + 0.25 * n.seed.w)
    if (value > bestValue) {
      best = n
      bestValue = value
    }
  }
  return best
}

function coupleReasons(
  f: Features,
  signals: Set<string>,
  ev: Record<Who, PersonEval>,
  profiles: Record<Who, TasteProfile>,
  active: Who[],
): Reason[] {
  const list: Ranked[] = []
  const push = (r: Ranked) => {
    if (!list.some((x) => x.kind === r.kind && x.label === r.label)) list.push(r)
  }
  const sideOf = (who: Who[]): ReasonSide | null =>
    who.length >= 2 ? 'all' : who.length === 1 ? sideOfWho(who[0]) : null
  const fans = (test: (p: TasteProfile) => boolean) => active.filter((who) => test(profiles[who]))

  // De qual filme avaliado cada pessoa vai lembrar.
  const na = active.includes('a') ? validNeighbor(ev.a) : undefined
  const nb = active.includes('b') ? validNeighbor(ev.b) : undefined
  if (na && nb && na.seed.id === nb.seed.id) {
    push({ kind: 'signal', label: `Lembra ${shortTitle(na.seed.details.title)}`, side: 'all', weight: 3 })
  } else {
    if (na) push({ kind: 'signal', label: `Lembra ${shortTitle(na.seed.details.title)}`, side: 0, weight: 3 })
    if (nb) push({ kind: 'signal', label: `Lembra ${shortTitle(nb.seed.details.title)}`, side: 1, weight: 3 })
  }

  // "Quem curtiu X também curtiu este" (recomendações da fonte), quando não deu para dizer "lembra".
  const fanSides = new Map<number, Who[]>()
  for (const who of active) {
    if (validNeighbor(ev[who])) continue
    const seed = profiles[who].liked.find((sd) => signals.has(`rec:${sd.id}`))
    if (seed) fanSides.set(seed.id, uniq([...(fanSides.get(seed.id) ?? []), who]))
  }
  for (const [id, who] of fanSides) {
    const seed = profiles[who[0]].liked.find((sd) => sd.id === id)!
    push({ kind: 'signal', label: `Fãs de ${shortTitle(seed.details.title)} curtem`, side: sideOf(who)!, weight: 2 })
  }

  // Traços do filme que cada pessoa curte.
  for (const [id, w] of f.style) {
    const side = sideOf(fans((p) => tagNet(p, id) >= 0.2))
    if (side !== null) push({ kind: 'style', label: f.tagNames.get(id) ?? id, side, weight: 1.5 + w })
  }
  for (const [id, w] of f.tags) {
    const side = sideOf(fans((p) => tagNet(p, id) >= 0.2))
    if (side !== null) push({ kind: 'tag', label: f.tagNames.get(id) ?? id, side, weight: 1 + w })
  }
  for (const g of f.genres) {
    const side = sideOf(fans((p) => likesTrait(p, `g:${g}`)))
    if (side !== null) push({ kind: 'genre', label: genreName(g), side, weight: 1 })
  }

  // Mesma direção (o candidato veio da filmografia de alguém que a pessoa curtiu) ou mesma franquia.
  const directorFans = new Map<string, Who[]>()
  const franchiseFans: Who[] = []
  for (const who of active) {
    for (const seed of profiles[who].liked) {
      if (signals.has(`dir:${seed.id}`)) {
        const name = seed.details.directors[0]?.name
        if (name) directorFans.set(name, uniq([...(directorFans.get(name) ?? []), who]))
      }
      if (f.collectionId !== null && f.collectionId === seed.features.collectionId && !franchiseFans.includes(who)) {
        franchiseFans.push(who)
      }
    }
  }
  for (const [name, who] of directorFans) push({ kind: 'people', label: `Direção de ${name}`, side: sideOf(who)!, weight: 2 })
  if (franchiseFans.length) push({ kind: 'people', label: 'Mesma franquia', side: sideOf(franchiseFans)!, weight: 1.5 })

  for (const code of f.countries) {
    if (code === 'US') continue
    const side = sideOf(fans((p) => likesTrait(p, `c:${code}`)))
    if (side !== null) push({ kind: 'origin', label: regionName(code), side, weight: 1 })
  }
  if (f.year) {
    const k = `e:${decadeOf(f.year)}`
    const side = sideOf(fans((p) => likesTrait(p, k)))
    if (side !== null) push({ kind: 'era', label: decadeLabel(decadeOf(f.year)), side, weight: 0.5 })
  }

  const byPriority = (x: Ranked, y: Ranked) => KIND_PRIORITY[x.kind] - KIND_PRIORITY[y.kind] || y.weight - x.weight
  // Primeiro o que é dos dois (o mais específico); depois alterna entre as pessoas;
  // gêneros e época em comum (genéricos) só no fim, se sobrar espaço.
  const generic = (r: Ranked) => r.kind === 'genre' || r.kind === 'era'
  const shared = list.filter((r) => r.side === 'all').sort(byPriority)
  const out: Ranked[] = shared.filter((r) => !generic(r)).slice(0, 3)
  const queues = [0, 1].map((s) => list.filter((r) => r.side === s).sort(byPriority))
  let added = true
  while (out.length < MAX_REASONS && added) {
    added = false
    for (const q of queues) {
      const next = q.shift()
      if (next && out.length < MAX_REASONS) {
        out.push(next)
        added = true
      }
    }
  }
  for (const r of shared.filter(generic)) if (out.length < MAX_REASONS) out.push(r)
  return out.map((r) => ({ kind: r.kind, label: r.label, side: r.side }))
}

function phrase(r: Reason): string {
  switch (r.kind) {
    case 'genre':
      return GENRES.find((g) => g.name === r.label)?.phrase ?? `o ${r.label.toLowerCase()}`
    case 'tag':
      return `o tema “${r.label}”`
    case 'style':
      return `o estilo “${r.label}”`
    case 'people':
      return r.label.startsWith('Direção') ? `a direção de ${r.label.replace(/^Direção de /, '')}` : 'a mesma franquia'
    case 'era':
      return `a vibe dos ${r.label.toLowerCase()}`
    default:
      return r.label.toLowerCase()
  }
}

const TRAIT_KINDS: ReasonKind[] = ['style', 'tag', 'people', 'genre', 'era']

/** Frase curta com os nomes (sem pronomes nem artigos de gênero). */
function coupleSummary(
  ev: Record<Who, PersonEval>,
  active: Who[],
  names: Record<Who, string>,
  reasons: Reason[],
): string {
  const na = active.includes('a') ? validNeighbor(ev.a) : undefined
  const nb = active.includes('b') ? validNeighbor(ev.b) : undefined
  const title = (n: Neighbor) => shortTitle(n.seed.details.title)
  let text: string
  if (na && nb) {
    text =
      na.seed.id === nb.seed.id
        ? `${names.a} e ${names.b} vão lembrar de ${title(na)}.`
        : `${names.a} vai lembrar de ${title(na)}; ${names.b}, de ${title(nb)}.`
  } else {
    const trait = (side: ReasonSide) => reasons.find((r) => r.side === side && TRAIT_KINDS.includes(r.kind))
    const parts = active.flatMap((who) => {
      const n = who === 'a' ? na : nb
      if (n) return [`${names[who]} vai lembrar de ${title(n)}`]
      const t = trait(sideOfWho(who)) ?? trait('all')
      return t ? [`${names[who]} curte ${phrase(t)}`] : []
    })
    const shared = trait('all')
    text = parts.length
      ? `${parts.join('; ')}.`
      : shared
        ? `Tem ${phrase(shared)} que ${names.a} e ${names.b} curtem.`
        : `Uma aposta para ${names.a} e ${names.b}.`
  }
  return text.replace(/…\./g, '…')
}

/* ---------------------------------- Motor ---------------------------------- */

async function couple(source: MovieSource, tastes: CoupleTastes, opts: CoupleOptions): Promise<CoupleResult> {
  const t0 = performance.now()
  const w: Weights = { ...DEFAULT_WEIGHTS, ...opts.weights }
  const names: Record<Who, string> = {
    a: opts.names?.a?.trim() || 'Pessoa 1',
    b: opts.names?.b?.trim() || 'Pessoa 2',
  }
  const limit = clamp(Math.round(Number.isFinite(opts.limit) ? opts.limit! : 18), 1, 40)
  const providers = new Set(opts.providers ?? [])
  const onlyProviders = Boolean(opts.onlyProviders && providers.size)
  const signals: Record<Who, TasteSignal[]> = { a: cleanSignals(tastes.a), b: cleanSignals(tastes.b) }
  const exclude = new Set([...(opts.exclude ?? []), ...signals.a.map((s) => s.id), ...signals.b.map((s) => s.id)])

  const meta = (extra: { candidates: number; detailed: number; coldStart: boolean; notice?: string }) => ({
    engine: 'casal-v1',
    source: source.id,
    providerFilter: onlyProviders,
    ms: Math.round(performance.now() - t0),
    ...extra,
  })
  const learnNotice = `Deem corações ou marquem “quero ver” em alguns filmes para a gente aprender o gosto de ${names.a} e ${names.b}.`

  // 0) Ninguém curtiu nada ainda: não há o que aprender (não é erro).
  if (!WHO.some((who) => signals[who].some((s) => s.w > 0))) {
    return {
      profiles: [
        { who: 'a', signals: signals.a.length, likes: [], dislikes: [] },
        { who: 'b', signals: signals.b.length, likes: [], dislikes: [] },
      ],
      shared: [],
      results: [],
      meta: meta({ candidates: 0, detailed: 0, coldStart: true, notice: learnNotice }),
    }
  }

  // 1) Detalha os sinais mais fortes de cada pessoa (com direção e, no TMDB, recomendações).
  const strongest = (list: TasteSignal[]) => [
    ...list.filter((s) => s.w > 0).sort((x, y) => y.w - x.w).slice(0, SEEDS_LIKED),
    ...list.filter((s) => s.w < 0).sort((x, y) => x.w - y.w).slice(0, SEEDS_DISLIKED),
  ]
  const chosen: Record<Who, TasteSignal[]> = { a: strongest(signals.a), b: strongest(signals.b) }
  const seedDetails = await source.getMovies(uniq([...chosen.a, ...chosen.b].map((s) => s.id)), { full: true })
  const byId = new Map(seedDetails.map((d) => [d.id, d]))
  const seedsOf = (list: TasteSignal[]) =>
    list.flatMap((s) => {
      const d = byId.get(s.id)
      return d ? [toSeed(s, d)] : []
    })

  // 2) Perfis
  const profiles: Record<Who, TasteProfile> = {
    a: buildProfile('a', seedsOf(chosen.a), signals.a.length),
    b: buildProfile('b', seedsOf(chosen.b), signals.b.length),
  }
  const summaries: CoupleResult['profiles'] = [summarizeProfile(profiles.a), summarizeProfile(profiles.b)]
  const shared = sharedChips(profiles.a, profiles.b)
  const active = WHO.filter((who) => profiles[who].liked.length > 0)
  const inactive = WHO.filter((who) => !active.includes(who))

  if (!active.length) {
    return {
      profiles: summaries,
      shared,
      results: [],
      meta: meta({
        candidates: 0,
        detailed: 0,
        coldStart: true,
        notice: 'Não encontramos os filmes curtidos de vocês neste catálogo.',
      }),
    }
  }

  // 3) Candidatos + pré-seleção barata
  const pool = await gatherCoupleCandidates(source, profiles, active, {
    providers: opts.providers,
    onlyProviders,
    exclude,
  })
  const pre = [...pool.values()]
    .filter((c) => c.movie.voteCount >= 20 && !exclude.has(c.movie.id))
    .map((c) => ({ c, s: preScore(c, profiles, active) }))
    .sort((x, y) => y.s - x.s)
  const picked = pre.slice(0, DETAIL_BUDGET)
  if (onlyProviders) {
    picked.push(...pre.slice(DETAIL_BUDGET).filter((x) => x.c.signals.has('prov')).slice(0, PROVIDER_BUDGET))
  }

  // 4) Detalhes dos candidatos
  const details = await source.getMovies(picked.map((x) => x.c.movie.id))
  const detailById = new Map(details.map((d) => [d.id, d]))

  // 5) Pontuação
  interface Scored {
    details: MovieDetails
    features: Features
    signals: Set<string>
    ev: Record<Who, PersonEval>
    score: number
    quality: number
    bonus: number
    outside?: boolean
  }
  const scored: Scored[] = []
  for (const { c } of picked) {
    const d = detailById.get(c.movie.id)
    if (!d) continue
    const f = featuresOf(d)
    const ev: Record<Who, PersonEval> = {
      a: evaluate(f, c.signals, profiles.a, w),
      b: evaluate(f, c.signals, profiles.b, w),
    }
    let mix =
      active.length === 2
        ? weightedGeometricMean([ev.a.aff, ev.b.aff], [0.5, 0.5])
        : ev[active[0]].aff * SINGLE_DISCOUNT
    // Quem ainda não curtiu nada, mas já disse do que não gosta, também pode vetar.
    for (const who of inactive) mix = clamp(mix - ev[who].pen)
    const quality = qualityOf(d)
    const bonus = active.length === 2 ? sharedBonus(f, profiles.a, profiles.b) : 0
    const score = clamp((1 - w.quality) * mix + w.quality * quality + bonus)
    scored.push({ details: d, features: f, signals: c.signals, ev, score, quality, bonus })
  }
  scored.sort((x, y) => y.score - x.score)

  // 6) Streamings do casal (igual ao heurístico v0)
  const notices: string[] = []
  let inside = scored
  let outside: Scored[] = []
  if (onlyProviders) {
    inside = scored.filter((s) => inProviders(s.details, providers))
    if (inside.length < MIN_INSIDE_PROVIDERS) {
      outside = scored
        .filter((s) => !inProviders(s.details, providers))
        .slice(0, Math.max(0, 12 - inside.length))
        .map((s) => ({ ...s, outside: true }))
      notices.push(
        inside.length
          ? `Só achamos ${inside.length} ${inside.length === 1 ? 'opção' : 'opções'} nos streamings de vocês — completamos com outras (marcadas).`
          : 'Nada nos streamings de vocês combinou bem desta vez. Mostrando as melhores opções em qualquer lugar.',
      )
    }
  }
  if (inactive.length === 1) {
    notices.push(
      `Ainda não sabemos do que ${names[inactive[0]]} gosta: por enquanto, as sugestões seguem o gosto de ${names[active[0]]}.`,
    )
  }

  // 7) Diversidade (MMR) + ordem final pela pontuação
  const byScore = (x: Scored, y: Scored) => y.score - x.score
  const chosenResults = [
    ...diversify(inside.slice(0, 60), (s) => s.score, (s) => s.features, limit).sort(byScore),
    ...diversify(outside, (s) => s.score, (s) => s.features, outside.length).sort(byScore),
  ]

  // 8) Explicações
  const results: CoupleScored[] = chosenResults.map((s) => {
    const reasons = coupleReasons(s.features, s.signals, s.ev, profiles, active)
    const personFit = (who: Who): PersonFit => {
      const e = s.ev[who]
      const liked = profiles[who].liked.length > 0
      const match = liked ? toMatchPercent((1 - w.quality) * e.aff + w.quality * s.quality + s.bonus) : null
      // "Pesou mais": o filme curtido que o candidato lembra (o mesmo da frase), a menos que a
      // lembrança de um não curtido pese mais.
      const near = validNeighbor(e) ?? e.best
      const likedInfluence = near ? NEIGHBOR_SHARE * near.v : 0
      const because =
        e.worst && e.pen >= 0.03 && e.pen > likedInfluence
          ? { id: e.worst.seed.id, title: e.worst.seed.details.title, liked: false }
          : liked && near
            ? { id: near.seed.id, title: near.seed.details.title, liked: true }
            : undefined
      return { who, match, ...(because ? { because } : {}) }
    }
    return {
      movie: toCard(s.details),
      score: round3(s.score),
      match: toMatchPercent(s.score),
      perRef: [],
      reasons,
      summary: coupleSummary(s.ev, active, names, reasons),
      quality: round3(s.quality),
      people: [personFit('a'), personFit('b')],
      ...(s.outside ? { outsideProviders: true } : {}),
    }
  })

  return {
    profiles: summaries,
    shared,
    results,
    meta: meta({
      candidates: pool.size,
      detailed: details.length,
      coldStart: active.length < 2,
      notice: notices.length ? notices.join(' ') : undefined,
    }),
  }
}

export const casalV1: RecommendationEngine & { couple: NonNullable<RecommendationEngine['couple']> } = {
  ...heuristicV0,
  id: 'casal-v1',
  name: 'Casal v1',
  description:
    'Aprende o gosto de cada um (corações, “quero ver”, Match) e cruza os dois perfis: só sobe o que agrada aos dois.',
  couple,
}
