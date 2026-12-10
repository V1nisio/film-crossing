import { EPOCAS, ORIGENS, TEMPOS, VIBES, WORLD_COUNTRIES } from '@/data/assistant'
import { genreName } from '@/data/genres'
import type { DiscoverFilters, SortKey } from '@/lib/filters'
import type { MovieSource } from '@/lib/sources/types'
import type { BlendResult, CardMovie, Movie, MovieDetails, Reason, ScoreParts, ScoredMovie } from '@/lib/types'
import { clamp, formatRating, toMatchPercent } from '@/lib/utils'
import { gatherCandidates, type Candidate } from './candidates'
import { diversify } from './diversity'
import { buildDna, buildReasons, buildSummary, shipName } from './explain'
import { featuresOf, type Features } from './features'
import { commonBonus, compare, dice, qualityOf, weightedGeometricMean, type Comparison } from './similarity'
import type { RecommendationEngine } from './types'
import { DEFAULT_WEIGHTS, type Weights } from './weights'

/**
 * ALGORITMO "HEURÍSTICO v0"
 *
 * 1. Gera candidatos (recomendações da fonte, combinações de gêneros/temas, mesmo diretor…)
 * 2. Pré-seleciona os ~44 mais promissores com dados baratos (gêneros, ano, idioma)
 * 3. Busca os detalhes deles (tags e streamings)
 * 4. Pontua a semelhança com cada filme de referência (similarity.ts)
 * 5. Cruza com MÉDIA GEOMÉTRICA ponderada (precisa agradar os dois lados)
 * 6. Mistura com a qualidade (nota do público) e um bônus pelo "DNA em comum"
 * 7. Aplica o filtro de streamings, diversifica (MMR) e gera as explicações
 */

const DETAIL_BUDGET = 44
const PROVIDER_BUDGET = 14
const MIN_INSIDE_PROVIDERS = 8

interface Scored {
  details: MovieDetails
  features: Features
  per: Comparison[]
  score: number
  quality: number
  /** Bônus pelo "DNA em comum" (gêneros/temas que todas as referências têm). */
  bonus: number
  signals: Set<string>
  outside?: boolean
}

const round3 = (x: number) => Math.round(x * 1000) / 1000

function roundParts(p: ScoreParts): ScoreParts {
  return {
    genres: round3(p.genres),
    tags: round3(p.tags),
    style: round3(p.style),
    era: round3(p.era),
    origin: round3(p.origin),
    runtime: round3(p.runtime),
    signals: round3(p.signals),
  }
}

function normalizeRefWeights(weights: number[] | undefined, n: number): number[] {
  if (!weights || weights.length !== n) return Array(n).fill(1 / n)
  const sum = weights.reduce((s, w) => s + Math.max(0, w), 0)
  return sum ? weights.map((w) => Math.max(0, w) / sum) : Array(n).fill(1 / n)
}

/** Pontuação barata (só com o resumo) para decidir quem merece ser detalhado. */
function preScore(c: Candidate, refs: Features[], refWeights: number[]): number {
  const f = featuresOf(c.movie)
  const sims = refs.map((r) => {
    const g = dice(f.genres, r.genres)
    const era = f.year && r.year ? Math.exp(-Math.abs(f.year - r.year) / 12) : 0.5
    const lang = f.language && f.language === r.language ? 1 : 0
    let s = 0.55 * g + 0.2 * era + 0.1 * lang
    if (c.signals.has(`rec:${r.id}`)) s += 0.22
    if (c.signals.has(`sim:${r.id}`)) s += 0.08
    if (c.signals.has(`dir:${r.id}`)) s += 0.15
    return s
  })
  let s = weightedGeometricMean(sims, refWeights)
  if ([...c.signals].some((sig) => sig.startsWith('tag:'))) s += 0.1
  if ([...c.signals].some((sig) => sig.startsWith('genre:'))) s += 0.04
  return s + 0.15 * qualityOf(c.movie)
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

async function blend(
  source: MovieSource,
  refs: MovieDetails[],
  opts: Parameters<RecommendationEngine['blend']>[2],
): Promise<BlendResult> {
  const t0 = performance.now()
  const w: Weights = { ...DEFAULT_WEIGHTS, ...opts.weights }
  const refWeights = normalizeRefWeights(opts.refWeights, refs.length)
  const refFeatures = refs.map(featuresOf)
  const providers = new Set(opts.providers ?? [])
  const onlyProviders = Boolean(opts.onlyProviders && providers.size)
  const exclude = new Set(opts.exclude ?? [])
  const limit = opts.limit ?? 24

  // 1) Candidatos
  const pool = await gatherCandidates(source, refs, refFeatures, {
    providers: opts.providers,
    onlyProviders,
    exclude,
  })

  // 2) Pré-seleção
  const pre = [...pool.values()]
    .filter((c) => c.movie.voteCount >= 20)
    .map((c) => ({ c, s: preScore(c, refFeatures, refWeights) }))
    .sort((a, b) => b.s - a.s)
  const chosen = pre.slice(0, DETAIL_BUDGET)
  if (onlyProviders) {
    chosen.push(...pre.slice(DETAIL_BUDGET).filter((x) => x.c.signals.has('prov')).slice(0, PROVIDER_BUDGET))
  }

  // 3) Detalhes
  const details = await source.getMovies(chosen.map((x) => x.c.movie.id))
  const byId = new Map(details.map((d) => [d.id, d]))

  // 4–6) Pontuação
  const scored: Scored[] = []
  for (const { c } of chosen) {
    const d = byId.get(c.movie.id)
    if (!d) continue
    const f = featuresOf(d)
    const per = refFeatures.map((r) => compare(f, r, c.signals, w))
    const mix = weightedGeometricMean(
      per.map((p) => p.similarity),
      refWeights,
    )
    const quality = qualityOf(d)
    const bonus = commonBonus(f, refFeatures)
    const score = clamp((1 - w.quality) * mix + w.quality * quality + bonus)
    scored.push({ details: d, features: f, per, score, quality, bonus, signals: c.signals })
  }
  scored.sort((a, b) => b.score - a.score)

  // 7a) Streamings do casal
  let notice: string | undefined
  let inside = scored
  let outside: Scored[] = []
  if (onlyProviders) {
    inside = scored.filter((s) => inProviders(s.details, providers))
    if (inside.length < MIN_INSIDE_PROVIDERS) {
      outside = scored
        .filter((s) => !inProviders(s.details, providers))
        .slice(0, Math.max(0, 12 - inside.length))
        .map((s) => ({ ...s, outside: true }))
      notice = inside.length
        ? `Só achamos ${inside.length} ${inside.length === 1 ? 'opção' : 'opções'} nos streamings de vocês — completamos com outras (marcadas).`
        : 'Nada nos streamings de vocês combinou bem desta vez. Mostrando as melhores opções em qualquer lugar.'
    }
  }

  // 7b) Diversidade (escolhe QUAIS entram) + ordem final pela pontuação
  const byScore = (a: Scored, b: Scored) => b.score - a.score
  const picked = [
    ...diversify(inside.slice(0, 60), (s) => s.score, (s) => s.features, limit).sort(byScore),
    ...diversify(outside, (s) => s.score, (s) => s.features, outside.length).sort(byScore),
  ]

  const results: ScoredMovie[] = picked.map((s) => {
    const reasons = buildReasons(s.features, refFeatures, refs, s.signals)
    return {
      movie: toCard(s.details),
      score: round3(s.score),
      match: toMatchPercent(s.score),
      perRef: s.per.map((p, i) => ({
        refId: refs[i].id,
        similarity: round3(p.similarity),
        // Mesma régua da nota geral (nota do público + DNA comum), só que contra UMA referência.
        // Como a média geométrica fica entre o menor e o maior valor, a % geral sempre fica entre as barras.
        match: toMatchPercent((1 - w.quality) * p.similarity + w.quality * s.quality + s.bonus),
        parts: roundParts(p.parts),
      })),
      reasons,
      summary: buildSummary(reasons, refs),
      quality: round3(s.quality),
      ...(s.outside ? { outsideProviders: true } : {}),
    }
  })

  return {
    refs,
    ship: refs.length >= 2 ? shipName(refs[0].title, refs[1].title) : '',
    dna: buildDna(refFeatures),
    results,
    meta: {
      engine: 'heuristico-v0',
      source: source.id,
      candidates: pool.size,
      detailed: details.length,
      ms: Math.round(performance.now() - t0),
      providerFilter: onlyProviders,
      notice,
    },
  }
}

/* ------------------------------- Assistente ------------------------------- */

/** Gerador pseudoaleatório com semente (resultados variados, mas reproduzíveis). */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(list: T[], rand: () => number): T[] {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

async function assistant(
  source: MovieSource,
  answers: Parameters<RecommendationEngine['assistant']>[1],
  opts: Parameters<RecommendationEngine['assistant']>[2],
): Promise<ScoredMovie[]> {
  const vibe = VIBES.find((v) => v.id === answers.vibe) ?? VIBES[VIBES.length - 1]
  const tempo = TEMPOS.find((t) => t.id === answers.tempo) ?? TEMPOS[3]
  const epoca = EPOCAS.find((e) => e.id === answers.epoca) ?? EPOCAS[3]
  const origem = ORIGENS.find((o) => o.id === answers.origem) ?? ORIGENS[3]
  const rand = seededRandom(opts.seed ?? 42)
  const exclude = new Set(opts.exclude ?? [])

  const base: DiscoverFilters = { ...vibe.filters, ...tempo.filters, ...epoca.filters, ...origem.filters }
  if (origem.id === 'mundo') base.countries = shuffle(WORLD_COUNTRIES.filter((c) => c !== 'BR'), rand).slice(0, 4)
  if (opts.onlyProviders && opts.providers?.length) base.providers = opts.providers

  const sorts: SortKey[] = vibe.id === 'surpresa' ? ['avaliacao', 'votos', 'popularidade'] : ['votos', 'avaliacao', 'popularidade']

  const collect = async (filters: DiscoverFilters, pages: number) => {
    const queries = sorts.map((sort) => ({ ...filters, sort, page: 1 + Math.floor(rand() * pages) }))
    const lists = await Promise.all(queries.map((q) => source.discover(q).catch(() => null)))
    const seen = new Map<number, Movie>()
    for (const l of lists) for (const m of l?.results ?? []) if (!exclude.has(m.id)) seen.set(m.id, m)
    return [...seen.values()]
  }

  let relaxed = false
  let movies = await collect(base, 2)
  if (movies.length < 8) {
    // Poucos resultados: afrouxa nota/votos e duração.
    relaxed = true
    const loose: DiscoverFilters = { ...base, minRating: undefined, minVotes: 40, runtimeMin: undefined }
    const extra = await collect(loose, 1)
    const ids = new Set(movies.map((m) => m.id))
    movies = [...movies, ...extra.filter((m) => !ids.has(m.id))]
  }

  const ranked = movies
    .map((m) => {
      const fit = vibe.genres.length ? m.genreIds.filter((g) => vibe.genres.includes(g)).length / vibe.genres.length : 1
      const q = qualityOf(m)
      return { m, q, s: 0.55 * q + 0.25 * fit + 0.2 * rand() }
    })
    .sort((a, b) => b.s - a.s)
    .slice(0, 40)

  const picked = diversify(ranked, (x) => x.s, (x) => featuresOf(x.m), opts.limit ?? 18, 0.75)

  return picked.map(({ m, q, s }) => {
    const reasons: Reason[] = [
      ...m.genreIds
        .filter((g) => vibe.genres.includes(g))
        .map((g): Reason => ({ kind: 'genre', label: genreName(g), side: 0 })),
      ...(m.year ? [{ kind: 'era', label: String(m.year), side: 0 } as Reason] : []),
      { kind: 'quality', label: `Nota ${formatRating(m.rating)}`, side: 0 },
      ...(relaxed ? [{ kind: 'filter', label: 'Filtros afrouxados', side: 0 } as Reason] : []),
    ]
    return {
      movie: m as CardMovie,
      score: round3(s),
      match: toMatchPercent(s),
      perRef: [],
      reasons,
      summary: `${vibe.emoji} ${vibe.label}${tempo.id !== 'tanto-faz' ? ` · ${tempo.hint}` : ''}${epoca.id !== 'tanto-faz' ? ` · ${epoca.hint}` : ''}`,
      quality: round3(q),
    }
  })
}

/* --------------------------------- Motor --------------------------------- */

export const heuristicV0: RecommendationEngine = {
  id: 'heuristico-v0',
  name: 'Heurístico v0',
  description:
    'Soma ponderada de semelhanças (gênero, temas, estilo, época, origem, duração) + sinais do TMDB; cruza filmes com média geométrica.',

  async similar(source, ref, opts) {
    const r = await blend(source, [ref], opts)
    return { ref, results: r.results, meta: r.meta }
  },

  blend,
  assistant,
}
