'use client'

import { Heart } from 'lucide-react'
import { useLists } from '@/lib/client/stores'
import type { CardMovie } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Coraçãozinho de "quero ver" que fica sobre o pôster. */
export function HeartButton({ movie, className }: { movie: CardMovie; className?: string }) {
  const { isWanted, toggleWant } = useLists()
  const active = isWanted(movie)
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        toggleWant(movie)
      }}
      aria-pressed={active}
      aria-label={active ? `Tirar ${movie.title} da nossa lista` : `Quero ver ${movie.title}`}
      title={active ? 'Na nossa lista' : 'Quero ver'}
      className={cn(
        'grid h-9 w-9 place-items-center rounded-full backdrop-blur-md transition-all duration-200 hover:scale-110',
        active ? 'bg-rose-brand text-white shadow-lg shadow-rose-brand/40' : 'bg-black/45 text-white/90 hover:bg-black/65',
        className,
      )}
    >
      <Heart key={String(active)} className={cn('h-[18px] w-[18px]', active && 'animate-pop-in fill-white')} />
    </button>
  )
}
