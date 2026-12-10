import type { ScoreParts } from '@/lib/types'
import { clamp } from '@/lib/utils'
import type { Features } from './features'
import type { Weights } from './weights'

/**
 * Funções de semelhança. Cada dimensão devolve um número de 0 a 1 e o total é
 * uma média ponderada pelos pesos (weights.ts). Tudo é explicável: a tela
 * mostra estas partes no "Ver cálculo".
 */

/** Coeficiente de Dice: 2·|A∩B| / (|A|+|B|). */
export function dice<T>(a: Set<T>, b: Set<T>): number {
  if (!a.size || !b.size) return 0
  let inter = 0
  for (const x of a) if (b.has(x)) inter++
  return (2 * inter) / (a.size + b.size)
}

/** Soma dos pesos das tags em comum. */
export function sharedWeight(a: Map<string, number>, b: Map<string, number>): number {
  let s = 0
  for (const [k, w] of a) {
    const w2 = b.get(k)
    if (w2 !== undefined) s += Math.min(w, w2)
  }
  return s
}

/** Curva de saturação: 1 tag em comum já conta bastante; 4+ quase o máximo. */
export function saturate(x: number, k: number): number {
  return 1 - Math.exp(-k * x)
}

function sharesDirector(a: Features, b: Features): boolean {
  for (const id of a.directors.keys()) if (b.directors.has(id)) return true
  return false
}

/** Qualidade "a priori": nota do público ajustada pela confiança (nº de votos). */
export function qualityOf(m: { rating: number; voteCount?: number; votes?: number }): number {
  const votes = m.voteCount ?? m.votes ?? 0
  const r = clamp((m.rating - 5.8) / 2.6)
  const confidence = 1 - Math.exp(-votes / 350)
  return r * (0.35 + 0.65 * confidence)
}

export interface Comparison {
  similarity: number
  parts: ScoreParts
}

/**
 * Compara um candidato `c` com um filme de referência `r`.
 * `signals` são pistas externas sobre o candidato, ex.: "rec:123" = apareceu
 * nas recomendações do TMDB para o filme 123.
 */
export function compare(c: Features, r: Features, signals: Set<string> | undefined, w: Weights): Comparison {
  const genres = dice(c.genres, r.genres)
  const tags = saturate(sharedWeight(c.tags, r.tags), 0.55)

  let style = saturate(sharedWeight(c.style, r.style), 0.8)
  const sameDirector = sharesDirector(c, r) || Boolean(signals?.has(`dir:${r.id}`))
  const sameCollection = c.collectionId !== null && c.collectionId === r.collectionId
  if (sameDirector) style = 1 - (1 - style) * 0.2
  if (sameCollection) style = 1 - (1 - style) * 0.35

  const era = c.year && r.year ? Math.exp(-Math.abs(c.year - r.year) / 12) : 0.5

  let country = 0
  for (const code of c.countries) if (r.countries.has(code)) country = Math.max(country, code === 'US' ? 0.5 : 1)
  const language = c.language && c.language === r.language ? (c.language === 'en' ? 0.5 : 1) : 0
  const origin = 0.6 * country + 0.4 * language

  const runtime = c.runtime && r.runtime ? Math.exp(-Math.abs(c.runtime - r.runtime) / 35) : 0.5

  let signalBoost = 0
  if (signals?.has(`rec:${r.id}`)) signalBoost += 0.1
  if (signals?.has(`sim:${r.id}`)) signalBoost += 0.04
  if (sameCollection) signalBoost += 0.04
  signalBoost *= w.signals

  const total = w.genres + w.tags + w.style + w.era + w.origin + w.runtime || 1
  const base =
    (w.genres * genres + w.tags * tags + w.style * style + w.era * era + w.origin * origin + w.runtime * runtime) /
    total

  return {
    similarity: clamp(base + signalBoost),
    parts: { genres, tags, style, era, origin, runtime, signals: signalBoost },
  }
}

/**
 * Média geométrica ponderada: só dá nota alta se o candidato agrada TODAS as
 * referências. (A média comum deixaria passar filmes que só agradam um lado.)
 */
export function weightedGeometricMean(values: number[], weights: number[]): number {
  const eps = 0.02
  let logSum = 0
  let wSum = 0
  values.forEach((v, i) => {
    const wi = weights[i] ?? 1
    logSum += wi * Math.log(v + eps)
    wSum += wi
  })
  return clamp(Math.exp(logSum / (wSum || 1)) - eps)
}

/** Bônus quando o candidato tem algo que TODAS as referências compartilham. */
export function commonBonus(c: Features, refs: Features[]): number {
  if (refs.length < 2) return 0
  let bonus = 0
  for (const g of c.genres) if (refs.every((r) => r.genres.has(g))) bonus += 0.025
  for (const id of [...c.tags.keys(), ...c.style.keys()]) {
    if (refs.every((r) => r.tags.has(id) || r.style.has(id))) bonus += 0.03
  }
  return Math.min(bonus, 0.08)
}

/** Semelhança entre dois candidatos (usada para diversificar a lista). */
export function itemSimilarity(a: Features, b: Features): number {
  const g = dice(a.genres, b.genres)
  const ta = new Set([...a.tags.keys(), ...a.style.keys()])
  const tb = new Set([...b.tags.keys(), ...b.style.keys()])
  const t = dice(ta, tb)
  const franchise = a.collectionId !== null && a.collectionId === b.collectionId ? 0.5 : 0
  return clamp(0.5 * g + 0.5 * t + franchise)
}
