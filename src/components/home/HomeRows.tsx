'use client'

import Link from 'next/link'
import { ArrowRight, Sparkles } from 'lucide-react'
import { MovieRow } from '@/components/movie/MovieRow'
import { ButtonLink } from '@/components/ui'
import { useCouple } from '@/lib/client/couple'
import { useApi } from '@/lib/client/useApi'
import { useCoupleRecs } from '@/lib/client/useCoupleRecs'
import type { Movie } from '@/lib/types'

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

const forYouTitle = (
  <>
    Feito pra <span className="italic text-rose-soft">vocês</span>
  </>
)

/**
 * "Feito pra vocês": o algoritmo do casal aprende com o que cada um curtiu
 * (corações, "quero ver" e votos do Match) e procura o que agrada aos dois.
 */
export function ForYouRow() {
  const { names } = useCouple()
  const { data, loading, error, ready, hasTaste, liked } = useCoupleRecs({ limit: 14 })

  if (!ready) return <MovieRow title={forYouTitle} movies={undefined} loading />

  if (!hasTaste) {
    return (
      <section className="glass relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-rose-brand/20 blur-3xl" aria-hidden="true" />
        <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-rose-soft">
          <Sparkles className="h-3.5 w-3.5" /> Feito pra vocês
        </p>
        <h2 className="font-display text-2xl sm:text-3xl">O algoritmo de {names.a} e {names.b} começa aqui</h2>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Ele aprende o gosto de cada um: joguem o Match, toquem no coração dos filmes que querem ver ou deem corações aos
          que já viram. Na hora aparece uma fileira só de vocês aqui.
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

  if (error || (data && !data.results.length)) return null

  const only = liked.a && !liked.b ? 'a' : liked.b && !liked.a ? 'b' : null
  const subtitle = only
    ? `Por enquanto só com o gosto de ${names[only]} — ${names[only === 'a' ? 'b' : 'a']}, curte uns filmes também!`
    : `Misturando o gosto de ${names.a} e ${names.b}`

  return (
    <MovieRow
      title={forYouTitle}
      subtitle={subtitle}
      movies={data?.results.map((r) => r.movie)}
      loading={loading}
      action={
        <Link href="/para-voces" className="text-sm font-medium text-rose-soft hover:underline">
          Ver tudo
        </Link>
      }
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
