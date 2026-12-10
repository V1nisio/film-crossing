import { isStyleTag, tagWeight } from '@/lib/i18n/keywords'
import type { CardMovie, MovieDetails } from '@/lib/types'

/**
 * "Impressão digital" de um filme: tudo que o algoritmo usa para comparar.
 * É aqui que você adicionaria novas características (ex.: embeddings da
 * sinopse, ritmo, paleta de cores...) num algoritmo próprio.
 */
export interface Features {
  id: number
  genres: Set<number>
  /** Tags de tema → peso (0,4 genérica · 1 normal). */
  tags: Map<string, number>
  /** Tags de estilo/tom → peso. */
  style: Map<string, number>
  /** ID da tag → nome para exibir. */
  tagNames: Map<string, string>
  countries: Set<string>
  language: string
  year: number | null
  runtime: number | null
  directors: Map<number, string>
  collectionId: number | null
  rating: number
  votes: number
  /** false quando só temos o resumo (sem tags/streamings). */
  detailed: boolean
}

export function featuresOf(m: CardMovie | MovieDetails): Features {
  const d = m as Partial<MovieDetails> & CardMovie
  const tags = new Map<string, number>()
  const style = new Map<string, number>()
  const tagNames = new Map<string, string>()

  for (const t of d.tags ?? []) {
    const key = t.original ?? t.name
    // Classifica pelo nome original; se ele não estiver nas listas, tenta pelo traduzido.
    let w = tagWeight(key)
    if (w === 1 && t.original) w = tagWeight(t.name)
    if (w <= 0) continue
    tagNames.set(t.id, t.name)
    if (isStyleTag(key) || isStyleTag(t.name)) style.set(t.id, w)
    else tags.set(t.id, w)
  }

  return {
    id: d.id,
    genres: new Set(d.genreIds ?? d.genres?.map((g) => g.id) ?? []),
    tags,
    style,
    tagNames,
    countries: new Set((d.countries ?? []).map((c) => c.code)),
    language: d.originalLanguage ?? '',
    year: d.year ?? null,
    runtime: d.runtime ?? null,
    directors: new Map((d.directors ?? []).map((p) => [p.id, p.name])),
    collectionId: d.collectionId ?? null,
    rating: d.rating ?? 0,
    votes: d.voteCount ?? 0,
    detailed: Array.isArray(d.tags),
  }
}

/** Tags mais "informativas" de um filme (para montar consultas e o DNA). */
export function topTagIds(f: Features, n: number, includeStyle = true): string[] {
  const entries = [...f.tags.entries(), ...(includeStyle ? [...f.style.entries()] : [])]
  return entries
    .filter(([, w]) => w >= 0.9)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([id]) => id)
}
