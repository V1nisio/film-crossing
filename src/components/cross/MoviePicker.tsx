'use client'

import Link from 'next/link'
import { RefreshCw, Star, X } from 'lucide-react'
import { Poster } from '@/components/movie/Poster'
import { MovieSearch } from '@/components/search/MovieSearch'
import { genreName } from '@/data/genres'
import type { Movie } from '@/lib/types'
import { cn, formatRating } from '@/lib/utils'

const TONES = {
  a: { ring: 'ring-side-a/50', text: 'text-side-a', bg: 'from-side-a/20', label: 'bg-side-a' },
  b: { ring: 'ring-side-b/50', text: 'text-side-b', bg: 'from-side-b/20', label: 'bg-side-b' },
  rose: { ring: 'ring-rose-brand/50', text: 'text-rose-soft', bg: 'from-rose-brand/20', label: 'bg-rose-brand' },
}

/** Caixa para escolher um filme (busca) e mostrar o escolhido. */
export function MoviePicker({
  tone,
  label,
  movie,
  loading,
  onSelect,
  onClear,
  excludeIds,
}: {
  tone: keyof typeof TONES
  label: string
  movie: Movie | null
  loading?: boolean
  onSelect: (m: Movie) => void
  onClear: () => void
  excludeIds?: number[]
}) {
  const t = TONES[tone]
  return (
    <div className={cn('glass relative rounded-3xl bg-gradient-to-br to-transparent p-4 ring-1 sm:p-5', t.bg, t.ring)}>
      <span className={cn('absolute -top-3 left-5 rounded-full px-3 py-1 text-xs font-bold text-wine-950 shadow-lg', t.label)}>
        {label}
      </span>
      {movie ? (
        <div className="flex gap-4 pt-1 animate-pop-in">
          <Link href={`/filme/${movie.id}`} className="h-36 w-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/15">
            <Poster title={movie.title} year={movie.year} path={movie.posterPath} size="w185" />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className="font-display text-xl leading-tight">{movie.title}</h3>
            <p className="mt-1 text-xs text-subtle">
              {[movie.year, movie.genreIds.slice(0, 2).map(genreName).join(' · ')].filter(Boolean).join(' · ')}
            </p>
            {movie.rating > 0 && (
              <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                <Star className="h-3 w-3 fill-gold text-gold" /> {formatRating(movie.rating)}
              </p>
            )}
            <p className="mt-2 line-clamp-2 text-xs text-muted">{movie.overview}</p>
            <div className="mt-auto flex gap-2 pt-2">
              <button
                type="button"
                onClick={onClear}
                className={cn('inline-flex items-center gap-1 text-xs font-semibold hover:underline', t.text)}
              >
                <RefreshCw className="h-3 w-3" /> Trocar
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClear}
            className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full text-subtle hover:bg-white/10 hover:text-ink"
            aria-label={`Remover ${movie.title}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : loading ? (
        <div className="flex gap-4 pt-1">
          <div className="skeleton h-36 w-24 rounded-xl" />
          <div className="flex-1 space-y-2 pt-2">
            <div className="skeleton h-5 w-3/4 rounded-full" />
            <div className="skeleton h-3 w-1/2 rounded-full" />
          </div>
        </div>
      ) : (
        <div className="pt-3">
          <MovieSearch onSelect={onSelect} placeholder="Digite o nome de um filme…" excludeIds={excludeIds} />
          <p className="mt-3 text-xs text-subtle">Dica: um filme que vocês amam — ou que cada um ama.</p>
        </div>
      )}
    </div>
  )
}
