'use client'

import { Check, Heart } from 'lucide-react'
import { useLists } from '@/lib/client/stores'
import type { CardMovie } from '@/lib/types'
import { cn } from '@/lib/utils'
import { buttonClasses } from '@/components/ui'

/** Botões "Quero ver" / "Já vimos" + nota do casal em corações. */
export function ListActions({ movie, className }: { movie: CardMovie; className?: string }) {
  const { isWanted, isSeen, toggleWant, toggleSeen, rate, seen } = useLists()
  const wanted = isWanted(movie)
  const watched = isSeen(movie)
  const hearts = seen.find((m) => m.id === movie.id && m.source === movie.source)?.hearts ?? 0

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <button
        type="button"
        onClick={() => toggleWant(movie)}
        aria-pressed={wanted}
        className={buttonClasses(wanted ? 'love' : 'glass', 'md')}
      >
        <Heart key={String(wanted)} className={cn('h-4 w-4', wanted && 'animate-pop-in fill-white')} />
        {wanted ? 'Na nossa lista' : 'Quero ver'}
      </button>
      <button
        type="button"
        onClick={() => toggleSeen(movie)}
        aria-pressed={watched}
        className={buttonClasses(watched ? 'gold' : 'glass', 'md')}
      >
        <Check className="h-4 w-4" />
        {watched ? 'Já vimos' : 'Marcar como visto'}
      </button>
      {watched && (
        <div className="glass flex items-center gap-0.5 rounded-full px-3 py-1.5" aria-label="Nota do casal">
          <span className="mr-1.5 text-xs text-subtle">Nota do casal</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => rate(movie, n === hearts ? 0 : n)}
              aria-label={`${n} ${n === 1 ? 'coração' : 'corações'}`}
              className="p-0.5 transition-transform hover:scale-125"
            >
              <Heart className={cn('h-4 w-4', n <= hearts ? 'fill-rose-brand text-rose-brand' : 'text-subtle')} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
