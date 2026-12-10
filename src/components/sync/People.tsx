'use client'

import type { ComponentProps } from 'react'
import type { Who } from '@/lib/sync/types'
import { cn } from '@/lib/utils'

export const initialOf = (name: string) => [...name.trim()][0]?.toUpperCase() ?? '?'

/** Bolinha com a inicial da pessoa, na cor dela (pessoa 1 = rosa, pessoa 2 = lilás). */
export function PersonAvatar({
  who,
  name,
  active = true,
  size = 'sm',
  className,
  ...props
}: { who: Who; name: string; active?: boolean; size?: 'xs' | 'sm' | 'md' } & ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full font-bold leading-none transition',
        size === 'xs' && 'h-5 w-5 text-[10px]',
        size === 'sm' && 'h-7 w-7 text-xs',
        size === 'md' && 'h-10 w-10 text-base',
        active
          ? who === 'a'
            ? 'bg-side-a text-wine-950'
            : 'bg-side-b text-wine-950'
          : who === 'a'
            ? 'border border-dashed border-side-a/50 bg-wine-900 text-side-a/60'
            : 'border border-dashed border-side-b/50 bg-wine-900 text-side-b/60',
        className,
      )}
      {...props}
    >
      {initialOf(name)}
    </span>
  )
}

/** "Quem é você?" — escolha entre as duas pessoas do casal. */
export function WhoPicker({
  names,
  value,
  onChange,
  disabledWho,
  size = 'md',
}: {
  names: Record<Who, string>
  value: Who | null
  onChange: (who: Who) => void
  /** Pessoa que já está em outro aparelho (só um aviso, dá pra escolher mesmo assim). */
  disabledWho?: Who | null
  size?: 'sm' | 'md'
}) {
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Quem é você">
      {(['a', 'b'] as const).map((w) => {
        const on = value === w
        return (
          <button
            key={w}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(w)}
            className={cn(
              'flex min-w-0 rounded-2xl border transition',
              size === 'md' ? 'flex-col items-center gap-2 px-2 py-3 text-center sm:flex-row sm:gap-3 sm:px-3 sm:text-left' : 'items-center gap-2.5 px-2.5 py-2 text-left',
              on
                ? w === 'a'
                  ? 'border-side-a bg-side-a/15'
                  : 'border-side-b bg-side-b/15'
                : 'border-white/10 bg-white/[0.04] hover:border-white/25',
            )}
          >
            <PersonAvatar who={w} name={names[w]} size={size === 'md' ? 'md' : 'sm'} />
            <span className="min-w-0 max-w-full">
              <span className="block truncate font-semibold">Sou {names[w]}</span>
              {disabledWho === w && <span className="block text-xs text-subtle">já está em outro celular</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
