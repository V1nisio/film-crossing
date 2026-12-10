'use client'

import { useId, useRef, useState } from 'react'
import { LoaderCircle, Search, Star } from 'lucide-react'
import { useApi, useDebounced } from '@/lib/client/useApi'
import type { Movie } from '@/lib/types'
import { cn, formatRating, img } from '@/lib/utils'

/**
 * Campo de busca com autocompletar. Usado no topo do site e nos seletores
 * de filme (Cruzar / Parecidos).
 */
export function MovieSearch({
  onSelect,
  placeholder = 'Buscar filme…',
  autoFocus,
  className,
  inputClassName,
  excludeIds,
}: {
  onSelect: (movie: Movie) => void
  placeholder?: string
  autoFocus?: boolean
  className?: string
  inputClassName?: string
  excludeIds?: number[]
}) {
  const listId = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const debounced = useDebounced(query.trim(), 250)
  const url = debounced.length >= 2 ? `/api/buscar?q=${encodeURIComponent(debounced)}` : null
  const { data, loading, error } = useApi<{ results: Movie[] }>(url)
  const results = (data?.results ?? []).filter((m) => !excludeIds?.includes(m.id)).slice(0, 8)
  const showList = open && query.trim().length >= 2
  const hasResults = showList && results.length > 0
  const activeIndex = Math.min(active, Math.max(results.length - 1, 0))
  const optionId = (i: number) => `${listId}-op-${i}`
  const status = !showList
    ? null
    : error
      ? error
      : !data && loading
        ? 'Procurando…'
        : !loading && data && results.length === 0
          ? 'Nenhum filme encontrado 😢'
          : null

  function move(delta: number) {
    const next = Math.min(Math.max(activeIndex + delta, 0), Math.max(results.length - 1, 0))
    setActive(next)
    requestAnimationFrame(() => document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' }))
  }

  function choose(movie: Movie) {
    onSelect(movie)
    setQuery('')
    setOpen(false)
    setActive(0)
  }

  return (
    <div className={cn('relative', className)}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <input
          type="search"
          value={query}
          autoFocus={autoFocus}
          placeholder={placeholder}
          aria-label={placeholder}
          role="combobox"
          aria-expanded={hasResults}
          aria-controls={hasResults ? listId : undefined}
          aria-activedescendant={hasResults ? optionId(activeIndex) : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
            setActive(0)
          }}
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current)
            setOpen(true)
          }}
          onBlur={() => {
            blurTimer.current = setTimeout(() => setOpen(false), 160)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setOpen(true)
              move(1)
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              move(-1)
            } else if (e.key === 'Enter' && results[activeIndex]) {
              e.preventDefault()
              choose(results[activeIndex])
            } else if (e.key === 'Escape') {
              setOpen(false)
            }
          }}
          className={cn(
            'h-11 w-full rounded-full border border-white/12 bg-white/[0.06] pl-10 pr-10 text-sm text-ink placeholder:text-subtle outline-none transition focus:border-rose-soft/60 focus:bg-white/[0.09] [&::-webkit-search-cancel-button]:hidden',
            inputClassName,
          )}
        />
        {loading && (
          <LoaderCircle className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-rose-soft" />
        )}
      </div>

      {showList && (
        <div className="glass-strong absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-2xl shadow-2xl shadow-black/60">
          {status && (
            <p role="status" className={cn('px-4 py-3 text-sm', error ? 'text-rose-soft' : 'text-subtle')}>
              {status}
            </p>
          )}
          {hasResults && (
            <ul id={listId} role="listbox" aria-label="Filmes encontrados" className="max-h-[22rem] overflow-y-auto p-1.5">
              {results.map((m, i) => {
                const poster = img(m.posterPath, 'w92')
                return (
                  // A opção é clicável direto (sem botão dentro): o foco fica no campo e as setas escolhem.
                  <li
                    key={m.id}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === activeIndex}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(m)}
                    className={cn(
                      'flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors',
                      i === activeIndex ? 'bg-white/10' : 'hover:bg-white/5',
                    )}
                  >
                    <span className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-wine-700">
                      {poster ? (
                        <img src={poster} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <span className="grid h-full w-full place-items-center text-lg">🎬</span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{m.title}</span>
                      <span className="block truncate text-xs text-subtle">
                        {[m.year, m.originalTitle !== m.title ? m.originalTitle : null].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    {m.rating > 0 && (
                      <span className="flex items-center gap-1 text-xs text-muted">
                        <Star className="h-3 w-3 fill-gold text-gold" />
                        {formatRating(m.rating)}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
