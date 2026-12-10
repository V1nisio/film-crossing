'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { Check, Star } from 'lucide-react'
import { genreName } from '@/data/genres'
import { useLists } from '@/lib/client/couple'
import type { CardMovie } from '@/lib/types'
import { cn, formatRating } from '@/lib/utils'
import { HeartButton } from './HeartButton'
import { Poster } from './Poster'

export function MovieCard({
  movie,
  badge,
  footer,
  className,
}: {
  movie: CardMovie
  /** Selo extra sobre o pôster (ex.: % de compatibilidade). */
  badge?: ReactNode
  /** Conteúdo abaixo do título. */
  footer?: ReactNode
  className?: string
}) {
  const { isSeen } = useLists()
  const seen = isSeen(movie)
  const genres = movie.genreIds.slice(0, 2).map(genreName).join(' · ')

  return (
    <div className={cn('group relative animate-fade-up', className)}>
      <Link href={`/filme/${movie.id}`} className="block rounded-2xl" prefetch={false}>
        <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-wine-800 ring-1 ring-white/10 transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_18px_40px_-14px_rgba(255,92,138,0.55)] group-hover:ring-rose-brand/50">
          <Poster title={movie.title} year={movie.year} path={movie.posterPath} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
          {movie.rating > 0 && (
            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
              <Star className="h-3 w-3 fill-gold text-gold" />
              {formatRating(movie.rating)}
            </span>
          )}
          {seen && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-mint/90 px-2 py-1 text-[11px] font-bold text-wine-950">
              <Check className="h-3 w-3" /> Já vimos
            </span>
          )}
          {badge}
        </div>
        <div className="mt-2.5 px-0.5">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-ink group-hover:text-rose-soft">
            {movie.title}
          </h3>
          <p className="mt-0.5 truncate text-xs text-subtle">
            {[movie.year, genres].filter(Boolean).join(' · ')}
          </p>
        </div>
      </Link>
      <HeartButton movie={movie} className="absolute right-2 top-2" />
      {footer}
    </div>
  )
}

export function MovieGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5', className)}>
      {children}
    </div>
  )
}
