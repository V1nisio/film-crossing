'use client'

import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'

const DEFAULT_PHRASES = [
  'Consultando o cupido…',
  'Cruzando o DNA dos filmes…',
  'Comparando gêneros, temas e estilos…',
  'Procurando o filme dos dois…',
  'Conferindo os streamings de vocês…',
]

export function LoveLoader({ phrases = DEFAULT_PHRASES }: { phrases?: string[] }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % phrases.length), 1600)
    return () => clearInterval(t)
  }, [phrases.length])
  return (
    <div className="flex flex-col items-center gap-4 py-14 text-center" role="status" aria-live="polite">
      <div className="relative h-16 w-24">
        <Heart className="absolute left-0 top-2 h-12 w-12 animate-heartbeat fill-side-a/80 text-side-a" />
        <Heart className="absolute right-0 top-2 h-12 w-12 animate-heartbeat fill-side-b/80 text-side-b [animation-delay:0.35s]" />
      </div>
      <p key={i} className="animate-fade-up font-display text-lg italic text-muted">
        {phrases[i]}
      </p>
    </div>
  )
}
