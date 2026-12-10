import { Clapperboard } from 'lucide-react'
import { cn, hashString, img, type ImgSize } from '@/lib/utils'

/** Gradientes usados quando não há pôster (modo demo ou filme sem imagem). */
const FALLBACKS: [string, string][] = [
  ['#7a1f4b', '#2a0b1d'],
  ['#5b2a86', '#1b0f2e'],
  ['#a3324f', '#2b0c16'],
  ['#3d2c7a', '#120d26'],
  ['#8a3b2d', '#2a0f0b'],
  ['#1f5466', '#0b1c22'],
  ['#7d2f6e', '#240c20'],
  ['#5e3a1a', '#1d1208'],
]

export function Poster({
  title,
  year,
  path,
  size = 'w342',
  className,
  showTitle = true,
  priority = false,
}: {
  title: string
  year?: number | null
  path: string | null
  size?: ImgSize
  className?: string
  /** Mostrar título no pôster genérico. */
  showTitle?: boolean
  /** Imagem principal da tela (acima da dobra): carrega já, com prioridade alta. */
  priority?: boolean
}) {
  const src = img(path, size)
  if (src) {
    return (
      // As imagens já vêm redimensionadas da CDN do TMDB, então não usamos next/image.
      <img
        src={src}
        alt={`Pôster de ${title}`}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        className={cn('h-full w-full object-cover', className)}
      />
    )
  }
  const [c1, c2] = FALLBACKS[hashString(title) % FALLBACKS.length]
  return (
    // "@container": o texto escala com a largura do pôster (cqw), do mini-card ao card do Match.
    <div
      className={cn('@container relative h-full w-full overflow-hidden', className)}
      style={{ background: `linear-gradient(160deg, ${c1}, ${c2})` }}
      role="img"
      aria-label={`Pôster de ${title}`}
    >
      <div
        className="absolute -left-6 -top-6 h-24 w-24 rounded-full opacity-40 blur-2xl"
        style={{ background: c1 }}
        aria-hidden="true"
      />
      <Clapperboard className="absolute bottom-[7cqw] right-[7cqw] h-[11cqw] w-[11cqw] text-white/20" aria-hidden="true" />
      {showTitle && (
        <div className="relative flex h-full w-full flex-col items-center justify-center p-[9cqw] text-center">
          <span className="line-clamp-5 font-display text-[clamp(0.7rem,12cqw,2.2rem)] leading-[1.1] text-white [overflow-wrap:anywhere]">
            {title}
          </span>
          {year ? (
            <span className="mt-[5cqw] text-[clamp(0.55rem,6cqw,0.85rem)] font-semibold tracking-[0.2em] text-white/55">{year}</span>
          ) : null}
        </div>
      )}
    </div>
  )
}
