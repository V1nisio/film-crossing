'use client'

import { useApi } from '@/lib/client/useApi'
import type { Movie, MovieDetails } from '@/lib/types'

/**
 * Devolve o filme `id`: usa o objeto já conhecido (ex.: escolhido na busca)
 * ou busca os detalhes na API (ex.: quando a página abre por um link).
 */
export function useMovie(id: number | null, known?: Movie | null): { movie: Movie | null; loading: boolean; error?: string } {
  const needsFetch = id !== null && (!known || known.id !== id)
  const { data, loading, error } = useApi<{ movie: MovieDetails }>(needsFetch ? `/api/filme/${id}` : null)
  if (id === null) return { movie: null, loading: false }
  if (known && known.id === id) return { movie: known, loading: false }
  return { movie: data?.movie ?? null, loading, error }
}
