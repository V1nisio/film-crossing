'use client'

import { useState } from 'react'
import { Play } from 'lucide-react'

/** Trailer do YouTube que só carrega ao clicar (página mais leve e sem cookies antes do clique). */
export function TrailerPlayer({ youtubeKey, title }: { youtubeKey: string; title: string }) {
  const [playing, setPlaying] = useState(false)
  return (
    <div className="relative aspect-video overflow-hidden rounded-3xl bg-black ring-1 ring-white/10">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${youtubeKey}?autoplay=1&rel=0`}
          title={`Trailer de ${title}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0" aria-label={`Ver trailer de ${title}`}>
          <img
            src={`https://i.ytimg.com/vi/${youtubeKey}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover opacity-70 transition group-hover:opacity-90"
          />
          <span className="absolute inset-0 grid place-items-center">
            <span className="bg-love grid h-16 w-16 place-items-center rounded-full shadow-2xl shadow-rose-brand/50 transition group-hover:scale-110">
              <Play className="h-7 w-7 translate-x-0.5 fill-white text-white" />
            </span>
          </span>
          <span className="absolute bottom-3 left-4 text-sm font-semibold text-white drop-shadow">Ver trailer</span>
        </button>
      )}
    </div>
  )
}
