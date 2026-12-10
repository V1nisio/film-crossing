'use client'

import { useRef, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { CardMovie } from '@/lib/types'
import { CardSkeleton, SectionHeader } from '@/components/ui'
import { MovieCard } from './MovieCard'

/** Carrossel horizontal de filmes. */
export function MovieRow({
  title,
  subtitle,
  action,
  movies,
  loading,
  renderBadge,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  movies: CardMovie[] | undefined
  loading?: boolean
  renderBadge?: (m: CardMovie) => ReactNode
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const scroll = (dir: number) => {
    const el = scroller.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' })
  }

  return (
    <section className="relative">
      <SectionHeader
        title={title}
        subtitle={subtitle}
        action={
          <div className="flex items-center gap-2">
            {action}
            <div className="hidden gap-1 md:flex">
              <button
                type="button"
                onClick={() => scroll(-1)}
                className="glass grid h-9 w-9 place-items-center rounded-full text-muted hover:text-ink"
                aria-label="Voltar"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scroll(1)}
                className="glass grid h-9 w-9 place-items-center rounded-full text-muted hover:text-ink"
                aria-label="Avançar"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        }
      />
      <div
        ref={scroller}
        className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6"
      >
        {loading && !movies?.length
          ? Array.from({ length: 7 }, (_, i) => <CardSkeleton key={i} className="w-36 shrink-0 sm:w-44" />)
          : movies?.map((m) => (
              <MovieCard key={`${m.source}-${m.id}`} movie={m} badge={renderBadge?.(m)} className="w-36 shrink-0 snap-start sm:w-44" />
            ))}
      </div>
    </section>
  )
}
