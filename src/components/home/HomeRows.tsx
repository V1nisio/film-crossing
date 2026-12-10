'use client'

import Link from 'next/link'
import { ArrowRight, Sparkles } from 'lucide-react'
import { useApp } from '@/components/AppProvider'
import { MovieRow } from '@/components/movie/MovieRow'
import { ButtonLink } from '@/components/ui'
import { seenIds, useLists, usePrefs, useStreamings } from '@/lib/client/stores'
import { useApi } from '@/lib/client/useApi'
import type { BlendResult, Movie } from '@/lib/types'

export function TrendingRow() {
  const { data, loading, error } = useApi<{ results: Movie[] }>('/api/tendencias')
  if (error) return null
  return (
    <MovieRow
      title="Em alta essa semana"
      subtitle="O que todo mundo está vendo agora"
      movies={data?.results}
      loading={loading}
      action={
        <Link href="/explorar?ordem=popularidade" className="hidden text-sm font-medium text-rose-soft hover:underline sm:inline">
          Ver mais
        </Link>
      }
    />
  )
}

/**
 * "Feito pra vocês": cruza até 4 filmes da lista do casal (os mais bem
 * avaliados em "já vimos", ou os últimos de "queremos ver") usando o mesmo
 * algoritmo do Cruzador.
 */
export function ForYouRow() {
  const { mode } = useApp()
  const { want, seen } = useLists()
  const { prefs } = usePrefs()
  const { ids: providers } = useStreamings()

  const loved = seen
    .filter((m) => m.source === mode && (m.hearts ?? 0) >= 4)
    .concat(want.filter((m) => m.source === mode))
  const seeds = Array.from(new Map(loved.map((m) => [m.id, m])).values()).slice(0, 4)

  const params = new URLSearchParams({ ids: seeds.map((m) => m.id).join(','), limite: '14' })
  if (prefs.onlyMine && providers.length) params.set('streamings', providers.join(','))
  if (prefs.hideSeen) {
    const excluded = seenIds(seen, mode)
    if (excluded.length) params.set('excluir', excluded.slice(0, 150).join(','))
  }
  const url = seeds.length >= 2 ? `/api/cruzar?${params}` : null
  const { data, loading, error } = useApi<BlendResult>(url)

  if (seeds.length < 2) {
    return (
      <section className="glass relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-rose-brand/20 blur-3xl" aria-hidden="true" />
        <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-rose-soft">
          <Sparkles className="h-3.5 w-3.5" /> Feito pra vocês
        </p>
        <h2 className="font-display text-2xl sm:text-3xl">Quanto mais vocês curtem, melhor fica</h2>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Toquem no coração dos filmes que querem ver (ou deem corações aos que já viram). Com 2 ou mais, a gente
          cruza tudo e monta uma fileira só de vocês aqui.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <ButtonLink href="/match" variant="love" size="sm">
            Jogar o Match <ArrowRight className="h-4 w-4" />
          </ButtonLink>
          <ButtonLink href="/explorar" variant="glass" size="sm">
            Explorar filmes
          </ButtonLink>
        </div>
      </section>
    )
  }

  if (error) return null
  const names = seeds.slice(0, 3).map((m) => m.title)
  return (
    <MovieRow
      title={
        <>
          Feito pra <span className="italic text-rose-soft">vocês</span>
        </>
      }
      subtitle={`Cruzando ${names.join(', ')}${seeds.length > 3 ? ' e mais' : ''}`}
      movies={data?.results.map((r) => r.movie)}
      loading={loading}
      renderBadge={(m) => {
        const r = data?.results.find((x) => x.movie.id === m.id)
        return r ? (
          <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-1 text-[11px] font-bold text-rose-soft backdrop-blur-md">
            {r.match}% 💘
          </span>
        ) : null
      }}
    />
  )
}
