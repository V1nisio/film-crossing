import type { Provider } from '@/lib/types'
import { cn, img, readableTextOn } from '@/lib/utils'

/** Logo de um streaming (do TMDB) ou um selo colorido (modo demo). */
export function ProviderLogo({ provider, size = 'md' }: { provider: Provider; size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'sm' ? 'h-6 w-6 text-[8px]' : size === 'lg' ? 'h-12 w-12 text-xs' : 'h-9 w-9 text-[10px]'
  const src = img(provider.logoPath, 'w92')
  if (src) {
    return (
      <img
        src={src}
        alt={provider.name}
        title={provider.name}
        loading="lazy"
        className={cn('shrink-0 rounded-lg object-cover ring-1 ring-white/15', dim)}
      />
    )
  }
  const bg = provider.color ?? '#46253d'
  return (
    <span
      role="img"
      aria-label={provider.name}
      title={provider.name}
      className={cn('grid shrink-0 place-items-center rounded-lg font-extrabold ring-1 ring-white/15', dim)}
      style={{ background: bg, color: readableTextOn(bg) }}
    >
      {provider.short ?? provider.name.slice(0, 2)}
    </span>
  )
}

export function ProviderBadges({
  providers,
  max = 4,
  size = 'sm',
  highlight,
}: {
  providers: Provider[]
  max?: number
  size?: 'sm' | 'md' | 'lg'
  /** IDs dos streamings do casal (ganham destaque). */
  highlight?: Set<number>
}) {
  if (!providers.length) return null
  const sorted = highlight?.size
    ? providers.slice().sort((a, b) => Number(highlight.has(b.id)) - Number(highlight.has(a.id)))
    : providers
  const shown = sorted.slice(0, max)
  const rest = providers.length - shown.length
  return (
    <div className="flex items-center gap-1.5">
      {shown.map((p) => (
        <span key={p.id} className={cn('rounded-lg', highlight?.has(p.id) && 'ring-2 ring-mint/80')}>
          <ProviderLogo provider={p} size={size} />
        </span>
      ))}
      {rest > 0 && <span className="text-xs text-subtle">+{rest}</span>}
    </div>
  )
}
