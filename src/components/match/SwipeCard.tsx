'use client'

import { useRef, useState } from 'react'
import { Star } from 'lucide-react'
import { Poster } from '@/components/movie/Poster'
import { genreName } from '@/data/genres'
import type { CardMovie } from '@/lib/types'
import { cn, formatRating } from '@/lib/utils'

export type Vote = 'no' | 'yes' | 'super'

const THRESHOLD_X = 110
const THRESHOLD_Y = 120

/** Card arrastável estilo "app de namoro": direita = quero, esquerda = passo, cima = super. */
export function SwipeCard({ movie, onVote }: { movie: CardMovie; onVote: (v: Vote) => void }) {
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const [leaving, setLeaving] = useState<Vote | null>(null)
  const start = useRef<{ x: number; y: number } | null>(null)

  function vote(v: Vote) {
    if (leaving) return
    setLeaving(v)
    window.setTimeout(() => onVote(v), 230)
  }

  const dx = drag?.x ?? 0
  const dy = drag?.y ?? 0
  const transform = leaving
    ? leaving === 'yes'
      ? 'translate(140%, 0) rotate(22deg)'
      : leaving === 'no'
        ? 'translate(-140%, 0) rotate(-22deg)'
        : 'translate(0, -130%) scale(0.9)'
    : `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`

  const yes = Math.max(0, Math.min(1, dx / THRESHOLD_X))
  const no = Math.max(0, Math.min(1, -dx / THRESHOLD_X))
  const sup = Math.max(0, Math.min(1, -dy / THRESHOLD_Y)) * (Math.abs(dx) < 60 ? 1 : 0)

  return (
    <div className="relative mx-auto w-full max-w-sm select-none">
      <div
        role="group"
        aria-label={movie.title}
        className={cn(
          'relative touch-none cursor-grab overflow-hidden rounded-[2rem] bg-wine-800 shadow-[0_30px_70px_-25px_rgba(0,0,0,0.9)] ring-1 ring-white/15 active:cursor-grabbing',
          !drag && 'transition-transform duration-300 ease-out',
        )}
        style={{ transform }}
        onPointerDown={(e) => {
          if (leaving) return
          start.current = { x: e.clientX, y: e.clientY }
          e.currentTarget.setPointerCapture(e.pointerId)
          setDrag({ x: 0, y: 0 })
        }}
        onPointerMove={(e) => {
          if (!start.current) return
          setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y })
        }}
        onPointerUp={() => {
          start.current = null
          if (dx > THRESHOLD_X) vote('yes')
          else if (dx < -THRESHOLD_X) vote('no')
          else if (dy < -THRESHOLD_Y && Math.abs(dx) < 60) vote('super')
          setDrag(null)
        }}
        onPointerCancel={() => {
          start.current = null
          setDrag(null)
        }}
      >
        <div className="pointer-events-none aspect-[2/3] w-full">
          <Poster title={movie.title} year={movie.year} path={movie.posterPath} size="w500" />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent p-5 pt-24">
          <h3 className="font-display text-2xl leading-tight text-white">{movie.title}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-white/70">
            {movie.year && <span>{movie.year}</span>}
            {movie.rating > 0 && (
              <span className="inline-flex items-center gap-1 text-gold">
                <Star className="h-3 w-3 fill-gold" /> {formatRating(movie.rating)}
              </span>
            )}
            <span>{movie.genreIds.slice(0, 3).map(genreName).join(' · ')}</span>
          </p>
          {movie.overview && <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-white/85">{movie.overview}</p>}
        </div>

        {/* Selos que aparecem ao arrastar */}
        <span
          className="pointer-events-none absolute left-5 top-6 -rotate-12 rounded-xl border-4 border-mint px-3 py-1 font-display text-3xl font-bold text-mint"
          style={{ opacity: leaving === 'yes' ? 1 : yes }}
        >
          QUERO
        </span>
        <span
          className="pointer-events-none absolute right-5 top-6 rotate-12 rounded-xl border-4 border-rose-brand px-3 py-1 font-display text-3xl font-bold text-rose-brand"
          style={{ opacity: leaving === 'no' ? 1 : no }}
        >
          PASSO
        </span>
        <span
          className="pointer-events-none absolute inset-x-0 top-1/3 mx-auto w-max rounded-xl border-4 border-gold px-3 py-1 font-display text-3xl font-bold text-gold"
          style={{ opacity: leaving === 'super' ? 1 : sup }}
        >
          SUPER ⭐
        </span>
      </div>
    </div>
  )
}
