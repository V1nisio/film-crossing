import 'server-only'
import { cacheLife } from 'next/cache'
import { config } from '@/lib/config'
import { mapLimit, sleep } from '@/lib/async'
import type { DiscoverFilters, SortKey } from '@/lib/filters'
import { genreName } from '@/data/genres'
import { isJunkTag, translateKeyword } from '@/lib/i18n/keywords'
import { KEYWORD_PT } from '@/lib/i18n/keywords-pt'
import type { Movie, MovieDetails, Paged, Person, Provider, Tag, WatchInfo } from '@/lib/types'
import { normalizeText, regionName, uniq } from '@/lib/utils'
import { SourceError, type MovieSource } from './types'

/* -------------------------------------------------------------------------- */
/*                               Cliente HTTP                                 */
/* -------------------------------------------------------------------------- */

const BASE = 'https://api.themoviedb.org/3'

type Params = Record<string, string | number | boolean | undefined>
type TmdbResult<T> = { ok: true; data: T } | { ok: false; status: number; message: string }

async function rawFetch<T>(path: string, params: Params): Promise<TmdbResult<T>> {
  const url = new URL(BASE + path)
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v))
  }
  const headers: Record<string, string> = { accept: 'application/json' }
  const { accessToken, apiKey } = config.tmdb
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  else url.searchParams.set('api_key', apiKey)

  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers })
    if (res.ok) return { ok: true, data: (await res.json()) as T }
    // Erros "definitivos" (chave inválida, não encontrado): pode guardar em cache.
    if (res.status === 401 || res.status === 404 || res.status === 422) {
      return { ok: false, status: res.status, message: await res.text() }
    }
    // Limite de requisições ou instabilidade: espera e tenta de novo.
    if (res.status === 429 || res.status >= 500) {
      const retryAfter = Number(res.headers.get('retry-after'))
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 400 * (attempt + 1))
      continue
    }
    return { ok: false, status: res.status, message: await res.text() }
  }
  // Lançar (em vez de retornar) evita que a falha temporária fique em cache.
  throw new Error(`TMDB indisponível (${path})`)
}

/** Respostas que mudam com frequência (busca, listas, descoberta). */
async function tmdbHours<T>(path: string, params: Params): Promise<TmdbResult<T>> {
  'use cache'
  cacheLife('hours')
  return rawFetch<T>(path, params)
}

/** Respostas estáveis (detalhes de filme, lista de streamings). */
async function tmdbDays<T>(path: string, params: Params): Promise<TmdbResult<T>> {
  'use cache'
  cacheLife('days')
  return rawFetch<T>(path, params)
}

async function tmdb<T>(path: string, params: Params, life: 'hours' | 'days' = 'hours'): Promise<T | null> {
  let res: TmdbResult<T>
  try {
    res = life === 'days' ? await tmdbDays<T>(path, params) : await tmdbHours<T>(path, params)
  } catch (err) {
    console.error('[tmdb]', path, err)
    throw new SourceError('O TMDB não respondeu agora. Tenta de novo em alguns segundos?', 502)
  }
  if (res.ok) return res.data
  if (res.status === 404) return null
  if (res.status === 401) {
    throw new SourceError(
      'A chave do TMDB foi recusada. Confira TMDB_ACCESS_TOKEN / TMDB_API_KEY no .env.local (ou na Vercel).',
      401,
    )
  }
  console.error('[tmdb]', path, res.status, res.message)
  throw new SourceError(`Erro ao falar com o TMDB (${res.status}).`, 502)
}

/* -------------------------------------------------------------------------- */
/*                         Formatos da API do TMDB                            */
/* -------------------------------------------------------------------------- */

interface TmdbMovie {
  id: number
  title?: string
  original_title?: string
  release_date?: string
  overview?: string
  poster_path: string | null
  backdrop_path: string | null
  genre_ids?: number[]
  genres?: { id: number; name: string }[]
  vote_average?: number
  vote_count?: number
  popularity?: number
  original_language?: string
  adult?: boolean
}

interface TmdbList {
  page: number
  total_pages: number
  total_results: number
  results: TmdbMovie[]
}

interface TmdbProvider {
  provider_id: number
  provider_name: string
  logo_path: string | null
  display_priority?: number
  display_priorities?: Record<string, number>
}

interface TmdbWatchRegion {
  link?: string
  flatrate?: TmdbProvider[]
  free?: TmdbProvider[]
  ads?: TmdbProvider[]
  rent?: TmdbProvider[]
  buy?: TmdbProvider[]
}

interface TmdbDetails extends TmdbMovie {
  runtime?: number | null
  tagline?: string | null
  origin_country?: string[]
  production_countries?: { iso_3166_1: string; name: string }[]
  spoken_languages?: { iso_639_1: string }[]
  belongs_to_collection?: { id: number; name: string } | null
  keywords?: { keywords?: { id: number; name: string }[] }
  credits?: {
    cast?: { id: number; name: string; character?: string; profile_path: string | null; order?: number }[]
    crew?: { id: number; name: string; job?: string; profile_path: string | null }[]
  }
  videos?: {
    results?: { key: string; site: string; type: string; official?: boolean; iso_639_1?: string }[]
  }
  'watch/providers'?: { results?: Record<string, TmdbWatchRegion> }
  recommendations?: TmdbList
}

/* -------------------------------------------------------------------------- */
/*                               Normalização                                 */
/* -------------------------------------------------------------------------- */

function toMovie(r: TmdbMovie): Movie {
  const date = r.release_date || null
  const year = date ? Number.parseInt(date.slice(0, 4), 10) : Number.NaN
  return {
    id: r.id,
    source: 'tmdb',
    title: r.title || r.original_title || 'Sem título',
    originalTitle: r.original_title || r.title || '',
    year: Number.isFinite(year) ? year : null,
    releaseDate: date,
    overview: r.overview || '',
    posterPath: r.poster_path ?? null,
    backdropPath: r.backdrop_path ?? null,
    genreIds: r.genre_ids ?? r.genres?.map((g) => g.id) ?? [],
    rating: Math.round((r.vote_average ?? 0) * 10) / 10,
    voteCount: r.vote_count ?? 0,
    popularity: r.popularity ?? 0,
    originalLanguage: r.original_language ?? '',
  }
}

function toProvider(p: TmdbProvider): Provider {
  return { id: p.provider_id, name: p.provider_name, logoPath: p.logo_path }
}

function toWatch(w: TmdbWatchRegion | undefined): WatchInfo | null {
  if (!w) return null
  const sort = (list?: TmdbProvider[]) =>
    (list ?? [])
      .slice()
      .sort((a, b) => (a.display_priority ?? 99) - (b.display_priority ?? 99))
      .map(toProvider)
  return {
    link: w.link ?? null,
    flatrate: sort(w.flatrate),
    free: sort(w.free),
    ads: sort(w.ads),
    rent: sort(w.rent),
    buy: sort(w.buy),
  }
}

function pickTrailer(videos: TmdbDetails['videos']): string | null {
  const list = (videos?.results ?? []).filter(
    (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'),
  )
  if (!list.length) return null
  const score = (v: (typeof list)[number]) =>
    (v.iso_639_1 === 'pt' ? 4 : 0) + (v.type === 'Trailer' ? 2 : 0) + (v.official ? 1 : 0)
  return list.slice().sort((a, b) => score(b) - score(a))[0].key
}

function toDetails(d: TmdbDetails, region: string): MovieDetails {
  const base = toMovie(d)
  const codes = uniq(
    d.origin_country?.length ? d.origin_country : (d.production_countries ?? []).map((c) => c.iso_3166_1),
  )
  const tags: Tag[] = (d.keywords?.keywords ?? [])
    .filter((k) => !isJunkTag(k.name))
    .map((k) => ({ id: String(k.id), name: translateKeyword(k.name), original: k.name }))
  const directors: Person[] = (d.credits?.crew ?? [])
    .filter((c) => c.job === 'Director')
    .map((c) => ({ id: c.id, name: c.name, role: 'Direção', photoPath: c.profile_path }))
  const cast: Person[] = (d.credits?.cast ?? [])
    .slice()
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .slice(0, 12)
    .map((c) => ({ id: c.id, name: c.name, role: c.character, photoPath: c.profile_path }))

  return {
    ...base,
    genres: (d.genres ?? []).map((g) => ({ id: g.id, name: genreName(g.id) === 'Outro' ? g.name : genreName(g.id) })),
    genreIds: (d.genres ?? []).map((g) => g.id),
    runtime: d.runtime || null,
    tagline: d.tagline || null,
    countries: codes.map((code) => ({ code, name: regionName(code) })),
    spokenLanguages: (d.spoken_languages ?? []).map((l) => l.iso_639_1),
    tags,
    directors,
    cast,
    trailerKey: pickTrailer(d.videos),
    watch: toWatch(d['watch/providers']?.results?.[region]),
    collectionId: d.belongs_to_collection?.id ?? null,
    collectionName: d.belongs_to_collection?.name ?? null,
    recommendations: d.recommendations?.results
      ?.filter((r) => !r.adult)
      .slice(0, 14)
      .map(toMovie),
  }
}

function toPaged(list: TmdbList | null): Paged<Movie> {
  if (!list) return { page: 1, totalPages: 0, totalResults: 0, results: [] }
  return {
    page: list.page,
    totalPages: Math.min(list.total_pages, 500), // o TMDB não deixa passar da página 500
    totalResults: list.total_results,
    results: list.results.filter((r) => !r.adult).map(toMovie),
  }
}

const SORT_MAP: Record<SortKey, string> = {
  popularidade: 'popularity.desc',
  avaliacao: 'vote_average.desc',
  recentes: 'primary_release_date.desc',
  votos: 'vote_count.desc',
}

function sortMovies(list: Movie[], sort: SortKey): Movie[] {
  const by: Record<SortKey, (m: Movie) => number> = {
    popularidade: (m) => m.popularity,
    avaliacao: (m) => m.rating,
    recentes: (m) => (m.releaseDate ? Date.parse(m.releaseDate) : 0),
    votos: (m) => m.voteCount,
  }
  return list.slice().sort((a, b) => by[sort](b) - by[sort](a))
}

/* -------------------------------------------------------------------------- */
/*                                  Fonte                                     */
/* -------------------------------------------------------------------------- */

const LANG = config.language
const REGION = config.region

function discoverParams(f: DiscoverFilters, country?: string): Params {
  const sort = f.sort ?? 'popularidade'
  const minVotesDefault = sort === 'avaliacao' ? 300 : sort === 'recentes' ? 20 : 50
  const hasProviders = Boolean(f.providers?.length)
  return {
    language: LANG,
    include_adult: false,
    include_video: false,
    page: f.page ?? 1,
    sort_by: SORT_MAP[sort],
    'vote_count.gte': f.minVotes ?? minVotesDefault,
    'vote_count.lte': f.maxVotes,
    'vote_average.gte': f.minRating,
    with_genres: f.genres?.length ? f.genres.join(f.genreMode === 'or' ? '|' : ',') : undefined,
    without_genres: f.excludeGenres?.length ? f.excludeGenres.join(',') : undefined,
    with_keywords: f.tags?.length ? f.tags.join('|') : undefined,
    with_watch_providers: hasProviders ? f.providers!.join('|') : undefined,
    watch_region: hasProviders ? REGION : undefined,
    with_watch_monetization_types: hasProviders ? 'flatrate|free|ads' : undefined,
    with_origin_country: country,
    with_original_language: f.language,
    'primary_release_date.gte': f.yearFrom ? `${f.yearFrom}-01-01` : undefined,
    'primary_release_date.lte': f.yearTo
      ? `${f.yearTo}-12-31`
      : sort === 'recentes'
        ? new Date().toISOString().slice(0, 10)
        : undefined,
    'with_runtime.gte': f.runtimeMin,
    'with_runtime.lte': f.runtimeMax,
    with_people: f.people?.length ? f.people.join('|') : undefined,
  }
}

export const tmdbSource: MovieSource = {
  id: 'tmdb',
  region: REGION,

  async search(query, opts) {
    const q = query.trim()
    if (!q) return []
    const data = await tmdb<TmdbList>('/search/movie', {
      query: q,
      language: LANG,
      include_adult: false,
      page: 1,
      year: opts?.year,
    })
    const nq = normalizeText(q)
    const movies = toPaged(data).results
    // Prioriza títulos exatos e filmes conhecidos (a busca do TMDB às vezes traz raridades primeiro).
    const score = (m: Movie) => {
      const t = normalizeText(m.title)
      const o = normalizeText(m.originalTitle)
      const exact = t === nq || o === nq ? 3 : t.startsWith(nq) || o.startsWith(nq) ? 1.5 : 0
      return exact + Math.log10(m.voteCount + 1) * 0.8 + (m.posterPath ? 0.5 : 0)
    }
    return movies.sort((a, b) => score(b) - score(a)).slice(0, 20)
  },

  async getMovie(id, opts) {
    const full = Boolean(opts?.full)
    const d = await tmdb<TmdbDetails>(
      `/movie/${id}`,
      {
        language: LANG,
        append_to_response: full
          ? 'keywords,credits,videos,watch/providers,recommendations'
          : 'keywords,watch/providers',
        include_video_language: full ? 'pt,en,null' : undefined,
      },
      'days',
    )
    if (!d) return null
    const details = toDetails(d, REGION)
    // Sem sinopse em português? Busca a versão em inglês.
    if (full && !details.overview && LANG !== 'en-US') {
      const en = await tmdb<TmdbDetails>(`/movie/${id}`, { language: 'en-US' }, 'days').catch(() => null)
      if (en?.overview) details.overview = en.overview
      if (!details.tagline && en?.tagline) details.tagline = en.tagline
    }
    return details
  },

  async getMovies(ids, opts) {
    const list = await mapLimit(uniq(ids), 6, (id) => tmdbSource.getMovie(id, opts))
    return list.filter((m): m is MovieDetails => Boolean(m))
  },

  async discover(f) {
    const countries = f.countries ?? []
    if (countries.length <= 1) {
      return toPaged(await tmdb<TmdbList>('/discover/movie', discoverParams(f, countries[0])))
    }
    // Vários países: uma consulta por país (até 6) e junta os resultados.
    const pages = await Promise.all(
      countries
        .slice(0, 6)
        .map((c) => tmdb<TmdbList>('/discover/movie', discoverParams(f, c)).then(toPaged).catch(() => null)),
    )
    const seen = new Set<number>()
    const merged: Movie[] = []
    for (const p of pages) for (const m of p?.results ?? []) if (!seen.has(m.id) && seen.add(m.id)) merged.push(m)
    return {
      page: f.page ?? 1,
      totalPages: Math.max(0, ...pages.map((p) => p?.totalPages ?? 0)),
      totalResults: pages.reduce((s, p) => s + (p?.totalResults ?? 0), 0),
      results: sortMovies(merged, f.sort ?? 'popularidade'),
    }
  },

  async trending() {
    const data = await tmdb<TmdbList>('/trending/movie/week', { language: LANG })
    return toPaged(data).results
  },

  async recommendations(id, page = 1) {
    const data = await tmdb<TmdbList>(`/movie/${id}/recommendations`, { language: LANG, page })
    return toPaged(data).results
  },

  async similar(id) {
    const data = await tmdb<TmdbList>(`/movie/${id}/similar`, { language: LANG, page: 1 })
    return toPaged(data).results
  },

  async providers() {
    const data = await tmdb<{ results: TmdbProvider[] }>(
      '/watch/providers/movie',
      { language: LANG, watch_region: REGION },
      'days',
    )
    const list = (data?.results ?? [])
      // Remove "canais" e versões com anúncio para a lista ficar limpa.
      .filter((p) => !/channel|with ads|amazon channel/i.test(p.provider_name))
      .sort(
        (a, b) =>
          (a.display_priorities?.[REGION] ?? a.display_priority ?? 999) -
          (b.display_priorities?.[REGION] ?? b.display_priority ?? 999),
      )
    return list.slice(0, 40).map(toProvider)
  },

  async findTags(query) {
    const q = query.trim()
    if (!q) return []
    // As keywords do TMDB são em inglês: se digitarem em português, buscamos também o termo original.
    const queries = uniq([q, ...englishKeywordsFor(q)]).slice(0, 3)
    const lists = await Promise.all(
      queries.map((term) =>
        tmdb<{ results: { id: number; name: string }[] }>('/search/keyword', { query: term, page: 1 }).catch(
          () => null,
        ),
      ),
    )
    const seen = new Set<number>()
    const tags: Tag[] = []
    for (const list of lists.reverse()) {
      for (const k of list?.results ?? []) {
        if (seen.has(k.id) || isJunkTag(k.name)) continue
        seen.add(k.id)
        tags.push({ id: String(k.id), name: translateKeyword(k.name), original: k.name })
      }
    }
    return tags.slice(0, 15)
  },
}

/** Termos em inglês cuja tradução começa com o texto digitado (ex.: "viagem no" → "time travel"). */
function englishKeywordsFor(query: string): string[] {
  const nq = normalizeText(query)
  if (nq.length < 3) return []
  const out: string[] = []
  for (const [en, pt] of Object.entries(KEYWORD_PT)) {
    if (normalizeText(pt).startsWith(nq)) out.push(en)
    if (out.length >= 2) break
  }
  return out
}
