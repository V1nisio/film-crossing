'use client'

import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { usePreferenceParams } from '@/components/filters/PrefToggles'
import { MovieCard, MovieGrid } from '@/components/movie/MovieCard'
import { buttonClasses, EmptyState, ErrorBox, GridSkeleton } from '@/components/ui'
import { filtersToParams, type DiscoverFilters } from '@/lib/filters'
import { fetchJson } from '@/lib/client/useApi'
import type { Movie, Paged } from '@/lib/types'

interface Loaded {
  key: string
  results: Movie[]
  page: number
  totalPages: number
  total: number
}

/** Grade de resultados do /api/descobrir com "carregar mais". Aplica as preferências do casal. */
export function DiscoverResults({ filters, emptyHint }: { filters: DiscoverFilters; emptyHint?: string }) {
  const pref = usePreferenceParams()
  // Streamings escolhidos no próprio filtro têm prioridade; senão, "só nos nossos" (se ligado).
  const explicitProviders = Boolean(filters.providers?.length)
  const params = filtersToParams({
    ...filters,
    page: undefined,
    providers: explicitProviders ? filters.providers : pref.onlyMine ? pref.providerIds : undefined,
  })
  const excluir = pref.params.get('excluir')
  if (excluir) params.set('excluir', excluir)
  const key = params.toString()

  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<{ key: string; message: string } | null>(null)
  const [moreLoading, setMoreLoading] = useState(false)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    const ctrl = new AbortController()
    fetchJson<Paged<Movie>>(`/api/descobrir?${key}&pagina=1`, { signal: ctrl.signal })
      .then((p) => setLoaded({ key, results: p.results, page: 1, totalPages: p.totalPages, total: p.totalResults }))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError({ key, message: err instanceof Error ? err.message : 'Erro ao carregar' })
      })
    return () => ctrl.abort()
  }, [key, nonce])

  const current = loaded?.key === key ? loaded : null
  const currentError = error?.key === key ? error.message : null

  async function loadMore() {
    if (!current) return
    setMoreLoading(true)
    try {
      const p = await fetchJson<Paged<Movie>>(`/api/descobrir?${key}&pagina=${current.page + 1}`)
      setLoaded((s) => {
        if (!s || s.key !== key) return s
        const ids = new Set(s.results.map((m) => m.id))
        return { ...s, results: [...s.results, ...p.results.filter((m) => !ids.has(m.id))], page: p.page, totalPages: p.totalPages }
      })
    } catch (err) {
      setError({ key, message: err instanceof Error ? err.message : 'Erro ao carregar' })
    } finally {
      setMoreLoading(false)
    }
  }

  if (currentError && !current) {
    return (
      <ErrorBox
        message={currentError}
        onRetry={() => {
          setError(null)
          setNonce((n) => n + 1)
        }}
      />
    )
  }
  if (!current) return <GridSkeleton />
  if (!current.results.length) {
    return (
      <EmptyState emoji="🔍" title="Nenhum filme com esses filtros">
        {emptyHint ??
          (pref.onlyMine || explicitProviders
            ? 'Tentem incluir mais streamings, desligar “Só nos nossos streamings” ou afrouxar algum filtro.'
            : 'Tentem afrouxar algum filtro.')}
      </EmptyState>
    )
  }

  return (
    <div>
      <p className="mb-4 text-xs text-subtle">
        {current.total.toLocaleString('pt-BR')} {current.total === 1 ? 'filme encontrado' : 'filmes encontrados'}
      </p>
      <MovieGrid>
        {current.results.map((m) => (
          <MovieCard key={m.id} movie={m} />
        ))}
      </MovieGrid>
      {current.page < current.totalPages && (
        <div className="mt-10 flex justify-center">
          <button type="button" onClick={loadMore} disabled={moreLoading} className={buttonClasses('glass', 'md')}>
            {moreLoading && <LoaderCircle className="h-4 w-4 animate-spin" />}
            Carregar mais filmes
          </button>
        </div>
      )}
    </div>
  )
}
