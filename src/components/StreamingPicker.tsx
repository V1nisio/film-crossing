'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { ProviderLogo } from '@/components/movie/ProviderBadges'
import { useApi } from '@/lib/client/useApi'
import type { Provider } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Lista de streamings da região (via /api/streamings). */
export function useProviders() {
  const { data, loading, error, reload } = useApi<{ providers: Provider[] }>('/api/streamings')
  return { providers: data?.providers ?? [], loading, error, reload }
}

/** Grade de streamings para marcar/desmarcar. */
export function StreamingPicker({
  selected,
  onToggle,
  initialCount = 12,
  size = 'md',
}: {
  selected: number[]
  onToggle: (id: number) => void
  /** Quantos mostrar antes do "ver todos" (os mais populares vêm primeiro). */
  initialCount?: number
  size?: 'sm' | 'md'
}) {
  const { providers, loading, error, reload } = useProviders()
  const [showAll, setShowAll] = useState(false)
  const chosen = new Set(selected)

  if (error) {
    return (
      <p className="text-sm text-rose-soft">
        Não deu para carregar os streamings.{' '}
        <button type="button" onClick={reload} className="underline">
          Tentar de novo
        </button>
      </p>
    )
  }
  if (loading && !providers.length) {
    return (
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="skeleton h-11 w-32 rounded-2xl" />
        ))}
      </div>
    )
  }

  // Os já escolhidos sempre aparecem, mesmo fora do "top".
  const top = providers.slice(0, initialCount)
  const extraChosen = providers.slice(initialCount).filter((p) => chosen.has(p.id))
  const visible = showAll ? providers : [...top, ...extraChosen]

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {visible.map((p) => {
          const on = chosen.has(p.id)
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onToggle(p.id)}
              aria-pressed={on}
              className={cn(
                'relative flex items-center gap-2 rounded-2xl border py-1.5 pl-1.5 pr-3 text-left transition',
                size === 'sm' ? 'text-xs' : 'text-sm',
                on
                  ? 'border-rose-brand/70 bg-rose-brand/15 text-ink shadow-[0_0_0_1px_rgba(255,92,138,0.35)]'
                  : 'border-white/10 bg-white/[0.04] text-muted hover:border-white/25 hover:text-ink',
              )}
            >
              <ProviderLogo provider={p} size="sm" />
              <span className="max-w-[9rem] truncate">{p.name}</span>
              {on && (
                <span className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-rose-brand text-white">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </button>
          )
        })}
      </div>
      {providers.length > initialCount && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-3 text-xs font-semibold text-rose-soft hover:underline"
        >
          {showAll ? 'Mostrar menos' : `Ver todos (${providers.length})`}
        </button>
      )}
    </div>
  )
}
