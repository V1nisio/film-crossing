import { DEMO_MOVIES } from '@/data/demo/movies'
import type { DemoMovie } from '@/data/demo/types'
import { DEMO_PROVIDER_BY_ID, DEMO_PROVIDERS } from '@/data/demo/providers'
import { genreName } from '@/data/genres'
import type { DiscoverFilters, SortKey } from '@/lib/filters'
import type { Movie, MovieDetails, Paged, Provider } from '@/lib/types'
import { hashString, normalizeText, regionName, slugify } from '@/lib/utils'
import type { MovieSource } from './types'

/**
 * Fonte de dados de DEMONSTRAÇÃO: um catálogo local (src/data/demo/movies.ts)
 * que imita a API do TMDB. Serve para rodar o app sem chave e para testar
 * o algoritmo de forma previsível.
 */

const PAGE_SIZE = 20

function personId(name: string) {
  return hashString(name) % 1_000_000_000
}

function toDetails(m: DemoMovie): MovieDetails {
  return {
    id: m.id,
    source: 'demo',
    title: m.title,
    originalTitle: m.originalTitle,
    year: m.year,
    releaseDate: `${m.year}-06-01`,
    overview: m.overview,
    posterPath: null,
    backdropPath: null,
    genreIds: m.genres,
    rating: m.rating,
    voteCount: m.votes,
    popularity: m.popularity,
    originalLanguage: m.language,
    genres: m.genres.map((id) => ({ id, name: genreName(id) })),
    runtime: m.runtime,
    tagline: m.tagline ?? null,
    countries: m.countries.map((code) => ({ code, name: regionName(code) })),
    spokenLanguages: [m.language],
    tags: m.tags.map((t) => ({ id: slugify(t), name: t })),
    directors: m.directors.map((name) => ({ id: personId(name), name, role: 'Direção', photoPath: null })),
    cast: m.cast.map((name) => ({ id: personId(name), name, photoPath: null })),
    trailerKey: null,
    watch: {
      link: null,
      flatrate: m.providers.map((id) => DEMO_PROVIDER_BY_ID.get(id)).filter((p): p is Provider => Boolean(p)),
      free: [],
      ads: [],
      rent: [],
      buy: [],
    },
    collectionId: m.collection ? personId(m.collection) : null,
    collectionName: m.collection ?? null,
  }
}

const ALL: MovieDetails[] = DEMO_MOVIES.map(toDetails)
const BY_ID = new Map(ALL.map((m) => [m.id, m]))

function toSummary(m: MovieDetails): Movie {
  return {
    id: m.id,
    source: m.source,
    title: m.title,
    originalTitle: m.originalTitle,
    year: m.year,
    releaseDate: m.releaseDate,
    overview: m.overview,
    posterPath: m.posterPath,
    backdropPath: m.backdropPath,
    genreIds: m.genreIds,
    rating: m.rating,
    voteCount: m.voteCount,
    popularity: m.popularity,
    originalLanguage: m.originalLanguage,
  }
}

function sortList(list: MovieDetails[], sort: SortKey): MovieDetails[] {
  const by: Record<SortKey, (m: MovieDetails) => number> = {
    popularidade: (m) => m.popularity,
    avaliacao: (m) => m.rating,
    recentes: (m) => m.year ?? 0,
    votos: (m) => m.voteCount,
  }
  return list.slice().sort((a, b) => by[sort](b) - by[sort](a) || b.popularity - a.popularity)
}

function matches(m: MovieDetails, f: DiscoverFilters): boolean {
  if (f.genres?.length) {
    const ok =
      f.genreMode === 'or'
        ? f.genres.some((g) => m.genreIds.includes(g))
        : f.genres.every((g) => m.genreIds.includes(g))
    if (!ok) return false
  }
  if (f.excludeGenres?.some((g) => m.genreIds.includes(g))) return false
  if (f.tags?.length) {
    const ids = new Set(m.tags.map((t) => t.id))
    if (!f.tags.some((t) => ids.has(t) || ids.has(slugify(t)))) return false
  }
  if (f.providers?.length) {
    const ids = new Set(m.watch?.flatrate.map((p) => p.id))
    if (!f.providers.some((p) => ids.has(p))) return false
  }
  if (f.countries?.length && !m.countries.some((c) => f.countries!.includes(c.code))) return false
  if (f.language && m.originalLanguage !== f.language) return false
  if (f.yearFrom && (m.year ?? 0) < f.yearFrom) return false
  if (f.yearTo && (m.year ?? 9999) > f.yearTo) return false
  if (f.minRating && m.rating < f.minRating) return false
  // Na demo os votos são aproximados; usamos o mínimo de votos de forma suave.
  if (f.minVotes && m.voteCount < Math.min(f.minVotes, 400)) return false
  if (f.maxVotes && m.voteCount > Math.max(f.maxVotes, 6000)) return false
  if (f.runtimeMin && (m.runtime ?? 0) < f.runtimeMin) return false
  if (f.runtimeMax && (m.runtime ?? 999) > f.runtimeMax) return false
  if (f.people?.length) {
    const ids = new Set([...m.directors, ...m.cast].map((p) => p.id))
    if (!f.people.some((p) => ids.has(p))) return false
  }
  return true
}

/** Semelhança simples usada para imitar as "recomendações" do TMDB na demo. */
function localAffinity(a: MovieDetails, b: MovieDetails): number {
  const ga = new Set(a.genreIds)
  const sharedGenres = b.genreIds.filter((g) => ga.has(g)).length
  const genreScore = (2 * sharedGenres) / (a.genreIds.length + b.genreIds.length || 1)
  const ta = new Set(a.tags.map((t) => t.id))
  const sharedTags = b.tags.filter((t) => ta.has(t.id)).length
  const sameCollection = a.collectionId && a.collectionId === b.collectionId ? 0.6 : 0
  const sameDirector = a.directors.some((d) => b.directors.some((x) => x.id === d.id)) ? 0.3 : 0
  return genreScore + sharedTags * 0.18 + sameCollection + sameDirector + b.rating / 40
}

export const demoSource: MovieSource = {
  id: 'demo',
  region: 'BR',

  async search(query, opts) {
    const q = normalizeText(query)
    if (!q) return []
    const scored = ALL.map((m) => {
      const t = normalizeText(m.title)
      const o = normalizeText(m.originalTitle)
      let s = 0
      if (t === q || o === q) s = 5
      else if (t.startsWith(q) || o.startsWith(q)) s = 3
      else if (t.includes(q) || o.includes(q)) s = 2
      else if (q.split(' ').every((w) => t.includes(w) || o.includes(w))) s = 1
      if (opts?.year && m.year !== opts.year) s = s ? s - 1.5 : 0
      return { m, s: s ? s + m.popularity / 100 : 0 }
    })
    return scored
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 20)
      .map((x) => toSummary(x.m))
  },

  async getMovie(id) {
    return BY_ID.get(id) ?? null
  },

  async getMovies(ids) {
    return ids.map((id) => BY_ID.get(id)).filter((m): m is MovieDetails => Boolean(m))
  },

  async discover(f): Promise<Paged<Movie>> {
    const list = sortList(
      ALL.filter((m) => matches(m, f)),
      f.sort ?? 'popularidade',
    )
    const page = Math.max(1, f.page ?? 1)
    const start = (page - 1) * PAGE_SIZE
    return {
      page,
      totalPages: Math.ceil(list.length / PAGE_SIZE),
      totalResults: list.length,
      results: list.slice(start, start + PAGE_SIZE).map(toSummary),
    }
  },

  async trending() {
    return sortList(ALL, 'popularidade').slice(0, 20).map(toSummary)
  },

  async recommendations(id, page = 1) {
    const ref = BY_ID.get(id)
    if (!ref) return []
    const ranked = ALL.filter((m) => m.id !== id)
      .map((m) => ({ m, s: localAffinity(ref, m) }))
      .sort((a, b) => b.s - a.s)
    const start = (page - 1) * 12
    return ranked.slice(start, start + 12).map((x) => toSummary(x.m))
  },

  async similar(id) {
    const ref = BY_ID.get(id)
    if (!ref) return []
    const g = new Set(ref.genreIds)
    return ALL.filter((m) => m.id !== id)
      .map((m) => ({
        m,
        s:
          m.genreIds.filter((x) => g.has(x)).length / Math.max(ref.genreIds.length, 1) -
          Math.abs((m.year ?? 2000) - (ref.year ?? 2000)) / 100,
      }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 12)
      .map((x) => toSummary(x.m))
  },

  async providers() {
    return DEMO_PROVIDERS
  },

  async findTags(query) {
    const q = normalizeText(query)
    const seen = new Map<string, string>()
    for (const m of ALL) for (const t of m.tags) if (normalizeText(t.name).includes(q)) seen.set(t.id, t.name)
    return Array.from(seen, ([id, name]) => ({ id, name })).slice(0, 15)
  },
}
