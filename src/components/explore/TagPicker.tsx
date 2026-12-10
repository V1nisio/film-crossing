'use client'

import { useState } from 'react'
import { Hash, LoaderCircle } from 'lucide-react'
import { useApi, useDebounced } from '@/lib/client/useApi'
import type { Tag } from '@/lib/types'
import { cn } from '@/lib/utils'

const SUGGESTIONS = ['viagem no tempo', 'amor proibido', 'road movie', 'casamento', 'paris', 'amizade', 'baseado em livro', 'reviravolta']

/** Procura temas (tags/keywords) por nome e devolve o escolhido. */
export function TagPicker({ onSelect, selectedIds }: { onSelect: (tag: Tag) => void; selectedIds: string[] }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const debounced = useDebounced(query.trim(), 300)
  const { data, loading } = useApi<{ tags: Tag[] }>(
    debounced.length >= 2 ? `/api/tags?q=${encodeURIComponent(debounced)}` : null,
  )
  const tags = (data?.tags ?? []).filter((t) => !selectedIds.includes(t.id)).slice(0, 10)

  return (
    <div>
      <div className="relative">
        <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Ex.: viagem no tempo, casamento, Paris…"
          aria-label="Procurar tema"
          className="h-10 w-full rounded-full border border-white/12 bg-white/[0.06] pl-9 pr-9 text-sm outline-none placeholder:text-subtle focus:border-rose-soft/60"
        />
        {loading && (
          <LoaderCircle className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-rose-soft" />
        )}
        {open && debounced.length >= 2 && data && (
          <ul className="glass-strong absolute inset-x-0 top-[calc(100%+0.4rem)] z-40 max-h-64 overflow-y-auto rounded-2xl p-1.5 shadow-2xl shadow-black/60">
            {tags.length ? (
              tags.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onSelect(t)
                      setQuery('')
                      setOpen(false)
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-white/10"
                  >
                    <span>#{t.name}</span>
                    {t.original && t.original !== t.name && <span className="truncate text-xs text-subtle">{t.original}</span>}
                  </button>
                </li>
              ))
            ) : (
              <li className="px-3 py-2 text-sm text-subtle">Nenhum tema encontrado. Tente em inglês também.</li>
            )}
          </ul>
        )}
      </div>
      {!query && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setQuery(s)
                setOpen(true)
              }}
              className={cn('rounded-full bg-white/5 px-2.5 py-1 text-xs text-subtle transition hover:bg-white/10 hover:text-ink')}
            >
              #{s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
