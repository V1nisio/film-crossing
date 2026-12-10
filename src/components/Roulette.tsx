'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Dices, Info } from 'lucide-react'
import { HeartButton } from '@/components/movie/HeartButton'
import { Poster } from '@/components/movie/Poster'
import { buttonClasses } from '@/components/ui'
import { genreName } from '@/data/genres'
import type { CardMovie } from '@/lib/types'
import { cn, formatRating } from '@/lib/utils'

/** Roleta: sorteia um filme da lista com uma animação de "rodando". */
export function Roulette({ movies, title = 'Deixa a sorte escolher' }: { movies: CardMovie[]; title?: string }) {
  const [index, setIndex] = useState<number | null>(null)
  const [spinning, setSpinning] = useState(false)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const list = timers.current
    return () => list.forEach((t) => window.clearTimeout(t))
  }, [])

  function spin() {
    if (!movies.length || spinning) return
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current.length = 0 // mesmo array: a limpeza do useEffect continua valendo
    const target = Math.floor(Math.random() * movies.length)
    const steps = 16 + Math.floor(Math.random() * 6)
    let elapsed = 0
    setSpinning(true)
    for (let i = 1; i <= steps; i++) {
      elapsed += 45 + i * i * 0.9 // vai desacelerando
      const idx = (((target - (steps - i)) % movies.length) + movies.length) % movies.length
      timers.current.push(
        window.setTimeout(() => {
          setIndex(idx)
          if (i === steps) setSpinning(false)
        }, elapsed),
      )
    }
  }

  const movie = index !== null ? movies[index % movies.length] : null
  const done = movie && !spinning

  return (
    <section className="glass relative overflow-hidden rounded-3xl p-5 sm:p-6">
      <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold/15 blur-3xl" aria-hidden="true" />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="mx-auto w-36 shrink-0 sm:mx-0 sm:w-40">
          <div
            className={cn(
              'aspect-[2/3] overflow-hidden rounded-2xl ring-1 ring-white/15 transition duration-150',
              spinning && 'scale-95 blur-[1px]',
              done && 'animate-pop-in ring-2 ring-gold shadow-[0_0_50px_rgba(255,203,128,0.35)]',
            )}
          >
            {movie ? (
              <Poster title={movie.title} year={movie.year} path={movie.posterPath} size="w342" />
            ) : (
              <div className="grid h-full w-full place-items-center bg-gradient-to-br from-gold/30 to-rose-brand/20 text-5xl">🎲</div>
            )}
          </div>
        </div>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">{title}</p>
          {done ? (
            <>
              <h3 className="mt-2 font-display text-3xl leading-tight">{movie.title}</h3>
              <p className="mt-1 text-sm text-subtle">
                {[movie.year, movie.genreIds.slice(0, 2).map(genreName).join(' · '), movie.rating ? `★ ${formatRating(movie.rating)}` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <p className="mt-3 font-display text-lg italic text-rose-soft">Hoje é dia deste! 🍿</p>
            </>
          ) : (
            <h3 className="mt-2 font-display text-2xl leading-tight">
              {spinning ? 'Rodando…' : `Não conseguem decidir? Sorteiem entre ${movies.length} filmes.`}
            </h3>
          )}
          <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
            <button type="button" onClick={spin} disabled={spinning || !movies.length} className={buttonClasses('gold', 'md')}>
              <Dices className={cn('h-5 w-5', spinning && 'animate-spin')} />
              {movie ? 'Girar de novo' : 'Girar a roleta'}
            </button>
            {done && (
              <>
                <Link href={`/filme/${movie.id}`} className={buttonClasses('glass', 'md')}>
                  <Info className="h-4 w-4" /> Detalhes
                </Link>
                <HeartButton movie={movie} className="h-11 w-11" />
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
