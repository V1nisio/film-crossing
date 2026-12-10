'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, Heart, ListPlus, Plus } from 'lucide-react'
import { PersonAvatar } from '@/components/sync/People'
import { buttonClasses } from '@/components/ui'
import { couple, useLists } from '@/lib/client/couple'
import type { CoupleDoc, MovieSnap, SeenItem, Who } from '@/lib/sync/types'
import { cn } from '@/lib/utils'

export const LIST_EMOJIS = ['🎬', '💕', '😂', '😱', '🎃', '😭', '🚀', '🌎', '🍿', '🏆', '🎄', '🌙', '🔥', '🧸', '🎶', '🕵️']

/** Corações de cada um para um filme já visto (cada pessoa na sua cor). */
export function RatingRows({ item, names, compact = false, className }: { item: SeenItem; names: CoupleDoc['names']; compact?: boolean; className?: string }) {
  return (
    <div className={cn(compact ? 'space-y-0.5' : 'space-y-1.5', className)}>
      {(['a', 'b'] as const).map((w) => {
        const r = item.ratings[w] ?? 0
        return (
          <div key={w} className="flex items-center gap-1.5" role="group" aria-label={`Nota de ${names[w]}`}>
            <PersonAvatar who={w} name={names[w]} size="xs" title={names[w]} />
            {!compact && <span className="w-20 truncate text-xs text-muted">{names[w]}</span>}
            <div className="flex">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => couple.rate(item, w, n === r ? 0 : n)}
                  className={cn('transition-transform hover:scale-125', compact ? 'p-px' : 'p-0.5')}
                  aria-label={`${names[w]}: ${n} ${n === 1 ? 'coração' : 'corações'}`}
                  aria-pressed={n === r}
                >
                  <Heart
                    className={cn(
                      compact ? 'h-3.5 w-3.5' : 'h-4 w-4',
                      n <= r ? (w === 'a' ? 'fill-side-a text-side-a' : 'fill-side-b text-side-b') : 'text-subtle/70',
                    )}
                  />
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Bolinhas de quem quer ver. Toque para marcar/desmarcar (no celular de cada um, só a própria). */
export function WantToggles({
  wants,
  names,
  me,
  onToggle,
  size = 'sm',
}: {
  wants: Who[]
  names: CoupleDoc['names']
  me: Who | null
  onToggle: (who: Who, on: boolean) => void
  size?: 'xs' | 'sm'
}) {
  return (
    <div className="flex items-center gap-1">
      {(['a', 'b'] as const).map((w) => {
        const on = wants.includes(w)
        const editable = !me || me === w
        const label = `${names[w]} ${on ? 'quer ver' : 'ainda não marcou'}`
        return editable ? (
          <button
            key={w}
            type="button"
            onClick={() => onToggle(w, !on)}
            aria-pressed={on}
            aria-label={on ? `${names[w]}: tirar o “quero ver”` : `${names[w]}: quero ver`}
            title={label}
            className="rounded-full transition hover:scale-110"
          >
            <PersonAvatar who={w} name={names[w]} active={on} size={size} />
          </button>
        ) : (
          <PersonAvatar key={w} who={w} name={names[w]} active={on} size={size} title={label} aria-label={label} />
        )
      })}
    </div>
  )
}

/** Formulário de lista nova (nome + emoji). */
export function NewListForm({
  onCreate,
  onCancel,
  initialName = '',
  initialEmoji = '🎬',
  submitLabel = 'Criar lista',
}: {
  onCreate: (name: string, emoji: string) => void
  onCancel?: () => void
  initialName?: string
  initialEmoji?: string
  submitLabel?: string
}) {
  const [name, setName] = useState(initialName)
  const [emoji, setEmoji] = useState(initialEmoji)
  function submit(e: FormEvent) {
    e.preventDefault()
    if (name.trim()) onCreate(name.trim(), emoji)
  }
  return (
    <form onSubmit={submit} className="space-y-2.5">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        autoFocus
        placeholder="Ex.: Maratona de terror, Pra chorar juntinhos…"
        aria-label="Nome da lista"
        className="h-10 w-full rounded-full border border-white/12 bg-white/[0.06] px-4 text-sm outline-none focus:border-rose-soft/60"
      />
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Emoji da lista">
        {LIST_EMOJIS.map((e) => (
          <button
            key={e}
            type="button"
            role="radio"
            aria-checked={emoji === e}
            onClick={() => setEmoji(e)}
            className={cn('grid h-8 w-8 place-items-center rounded-lg text-lg transition', emoji === e ? 'bg-rose-brand/30 ring-1 ring-rose-brand' : 'hover:bg-white/10')}
          >
            {e}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={!name.trim()} className={buttonClasses('love', 'sm')}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={buttonClasses('ghost', 'sm')}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}

/** Botão "Listas": guardar o filme em qualquer lista do casal (ou criar uma nova). */
export function AddToListMenu({ movie, className, align = 'left' }: { movie: MovieSnap; className?: string; align?: 'left' | 'right' }) {
  const { lists, listsWith } = useLists()
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const inLists = new Set(listsWith(movie))

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={box} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v)
          setCreating(false)
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        className={buttonClasses('glass', 'md')}
      >
        <ListPlus className="h-4 w-4" /> Listas{inLists.size > 0 && <span className="text-rose-soft">({inLists.size})</span>}
      </button>
      {open && (
        <div
          role="menu"
          className={cn(
            'glass-strong absolute top-full z-40 mt-2 w-[min(18rem,calc(100vw-2rem))] animate-fade-up rounded-2xl p-2 shadow-2xl shadow-black/60',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          <p className="px-2 pb-1 pt-1 text-xs font-semibold uppercase tracking-wider text-subtle">Guardar em…</p>
          {lists.map((l) => {
            const on = inLists.has(l.id)
            return (
              <button
                key={l.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={on}
                onClick={() => (on ? couple.removeFromList(l.id, movie) : couple.addToList(l.id, movie))}
                className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left text-sm transition hover:bg-white/10"
              >
                <span className="text-base" aria-hidden="true">
                  {l.emoji}
                </span>
                <span className="min-w-0 flex-1 truncate">{l.name}</span>
                <span className="text-xs text-subtle">{l.items.length}</span>
                <span className={cn('grid h-5 w-5 place-items-center rounded-md border', on ? 'border-rose-deep bg-rose-deep text-white' : 'border-white/20')}>
                  {on && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            )
          })}
          <div className="mt-1 border-t border-white/10 px-1 pt-2">
            {creating ? (
              <NewListForm
                submitLabel="Criar e guardar"
                onCancel={() => setCreating(false)}
                onCreate={(name, emoji) => {
                  const id = couple.createList(name, emoji)
                  couple.addToList(id, movie)
                  setCreating(false)
                }}
              />
            ) : (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex w-full items-center gap-2 rounded-xl px-1.5 py-2 text-sm font-semibold text-rose-soft hover:bg-white/10"
              >
                <Plus className="h-4 w-4" /> Nova lista
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
