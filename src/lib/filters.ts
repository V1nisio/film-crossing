/**
 * Filtros de descoberta compartilhados entre telas, API e fontes de dados,
 * com conversão para/desde a URL (parâmetros em português, para links legíveis).
 */

export type SortKey = 'popularidade' | 'avaliacao' | 'recentes' | 'votos'

export interface DiscoverFilters {
  genres?: number[]
  /** 'and' = precisa ter todos os gêneros; 'or' = qualquer um. */
  genreMode?: 'and' | 'or'
  excludeGenres?: number[]
  /** IDs de tag (keywords do TMDB). Semântica OU. */
  tags?: string[]
  /** IDs de streaming. Semântica OU. */
  providers?: number[]
  /** Países de origem. Semântica OU. */
  countries?: string[]
  language?: string
  yearFrom?: number
  yearTo?: number
  minRating?: number
  minVotes?: number
  maxVotes?: number
  runtimeMin?: number
  runtimeMax?: number
  /** Pessoas (diretores/elenco). Semântica OU. */
  people?: number[]
  sort?: SortKey
  page?: number
}

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'popularidade', label: 'Mais populares' },
  { value: 'avaliacao', label: 'Mais bem avaliados' },
  { value: 'recentes', label: 'Mais recentes' },
  { value: 'votos', label: 'Mais votados' },
]

type Kind = 'ints' | 'strings' | 'int' | 'float' | 'string'

const FIELDS: { key: keyof DiscoverFilters; param: string; kind: Kind }[] = [
  { key: 'genres', param: 'generos', kind: 'ints' },
  { key: 'genreMode', param: 'modo', kind: 'string' },
  { key: 'excludeGenres', param: 'semGeneros', kind: 'ints' },
  { key: 'tags', param: 'tags', kind: 'strings' },
  { key: 'providers', param: 'streamings', kind: 'ints' },
  { key: 'countries', param: 'paises', kind: 'strings' },
  { key: 'language', param: 'idioma', kind: 'string' },
  { key: 'yearFrom', param: 'de', kind: 'int' },
  { key: 'yearTo', param: 'ate', kind: 'int' },
  { key: 'minRating', param: 'nota', kind: 'float' },
  { key: 'minVotes', param: 'votosMin', kind: 'int' },
  { key: 'maxVotes', param: 'votosMax', kind: 'int' },
  { key: 'runtimeMin', param: 'duracaoMin', kind: 'int' },
  { key: 'runtimeMax', param: 'duracaoMax', kind: 'int' },
  { key: 'people', param: 'pessoas', kind: 'ints' },
  { key: 'sort', param: 'ordem', kind: 'string' },
  { key: 'page', param: 'pagina', kind: 'int' },
]

const SORT_KEYS = new Set<SortKey>(['popularidade', 'avaliacao', 'recentes', 'votos'])

export function filtersFromParams(sp: URLSearchParams): DiscoverFilters {
  const f: Record<string, unknown> = {}
  for (const { key, param, kind } of FIELDS) {
    const raw = sp.get(param)
    if (raw === null || raw === '') continue
    switch (kind) {
      case 'ints': {
        const list = raw
          .split(/[,|]/)
          .map((v) => Number.parseInt(v, 10))
          .filter(Number.isFinite)
        if (list.length) f[key] = list
        break
      }
      case 'strings': {
        const list = raw
          .split(/[,|]/)
          .map((v) => v.trim())
          .filter(Boolean)
        if (list.length) f[key] = list
        break
      }
      case 'int': {
        const n = Number.parseInt(raw, 10)
        if (Number.isFinite(n)) f[key] = n
        break
      }
      case 'float': {
        const n = Number.parseFloat(raw.replace(',', '.'))
        if (Number.isFinite(n)) f[key] = n
        break
      }
      case 'string':
        f[key] = raw
        break
    }
  }
  const out = f as DiscoverFilters
  if (out.sort && !SORT_KEYS.has(out.sort)) delete out.sort
  if (out.genreMode && out.genreMode !== 'and' && out.genreMode !== 'or') delete out.genreMode
  if (out.countries) out.countries = out.countries.map((c) => c.toUpperCase())
  return out
}

export function filtersToParams(f: DiscoverFilters, base?: URLSearchParams): URLSearchParams {
  const sp = new URLSearchParams(base)
  for (const { key, param } of FIELDS) {
    const value = f[key]
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) {
      sp.delete(param)
      continue
    }
    sp.set(param, Array.isArray(value) ? value.join(',') : String(value))
  }
  return sp
}

export function filtersToQuery(f: DiscoverFilters): string {
  return filtersToParams(f).toString()
}

/** Conta quantos filtros "de verdade" estão ativos (para o badge do botão). */
export function activeFilterCount(f: DiscoverFilters): number {
  let n = 0
  if (f.genres?.length) n++
  if (f.excludeGenres?.length) n++
  if (f.tags?.length) n++
  if (f.countries?.length) n++
  if (f.language) n++
  if (f.yearFrom || f.yearTo) n++
  if (f.minRating) n++
  if (f.runtimeMin || f.runtimeMax) n++
  return n
}
