'use client'

import { useId, type ReactNode } from 'react'
import { Ban, X } from 'lucide-react'
import { Flag } from '@/components/movie/Flag'
import { StreamingPicker } from '@/components/StreamingPicker'
import { FEATURED_COUNTRIES, LANGUAGES } from '@/data/countries'
import { GENRES } from '@/data/genres'
import type { DiscoverFilters } from '@/lib/filters'
import { cn, formatRuntime } from '@/lib/utils'
import { TagPicker } from './TagPicker'

export const DECADES: { label: string; from?: number; to?: number }[] = [
  { label: 'Antes de 1960', to: 1959 },
  { label: 'Anos 60', from: 1960, to: 1969 },
  { label: 'Anos 70', from: 1970, to: 1979 },
  { label: 'Anos 80', from: 1980, to: 1989 },
  { label: 'Anos 90', from: 1990, to: 1999 },
  { label: 'Anos 2000', from: 2000, to: 2009 },
  { label: 'Anos 2010', from: 2010, to: 2019 },
  { label: 'De 2020 pra cá', from: 2020 },
]

export const RUNTIMES: { label: string; min?: number; max?: number }[] = [
  { label: 'Até 1h30', min: 60, max: 90 },
  { label: 'Até 2h', min: 60, max: 120 },
  { label: 'Mais de 2h', min: 120 },
]

const RATINGS = [0, 6, 6.5, 7, 7.5, 8]

function pill(active: boolean, extra?: string) {
  return cn(
    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition',
    active
      ? 'border-rose-brand/70 bg-rose-brand/20 text-ink'
      : 'border-white/10 bg-white/[0.04] text-muted hover:border-white/25 hover:text-ink',
    extra,
  )
}

function Group({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="mb-2 flex items-baseline gap-2 text-sm font-semibold">
        {title}
        {hint && <span className="text-xs font-normal text-subtle">{hint}</span>}
      </p>
      {children}
    </div>
  )
}

/** Todos os filtros do Explorar. */
export function FilterPanel({
  filters,
  labels,
  onChange,
}: {
  filters: DiscoverFilters
  /** Nome para exibir de cada tag selecionada. */
  labels: Map<string, string>
  onChange: (next: DiscoverFilters, newLabels?: Map<string, string>) => void
}) {
  const included = new Set(filters.genres ?? [])
  const excluded = new Set(filters.excludeGenres ?? [])
  const countries = new Set(filters.countries ?? [])

  function cycleGenre(id: number) {
    const inc = new Set(included)
    const exc = new Set(excluded)
    if (inc.has(id)) {
      inc.delete(id)
      exc.add(id)
    } else if (exc.has(id)) {
      exc.delete(id)
    } else {
      inc.add(id)
    }
    onChange({ ...filters, genres: [...inc], excludeGenres: [...exc] })
  }

  function toggleCountry(code: string) {
    const next = new Set(countries)
    if (next.has(code)) next.delete(code)
    else next.add(code)
    onChange({ ...filters, countries: [...next] })
  }

  const decadeActive = (d: (typeof DECADES)[number]) => filters.yearFrom === d.from && filters.yearTo === d.to
  const runtimeActive = (r: (typeof RUNTIMES)[number]) => filters.runtimeMin === r.min && filters.runtimeMax === r.max
  const hidden = filters.maxVotes !== undefined

  return (
    <div className="glass grid gap-7 rounded-3xl p-5 sm:p-6 lg:grid-cols-2">
      <div className="space-y-7">
        <Group title="Gêneros" hint="1 toque inclui · 2 toques exclui">
          <div className="flex flex-wrap gap-1.5">
            {GENRES.filter((g) => g.id !== 10770).map((g) => {
              const inc = included.has(g.id)
              const exc = excluded.has(g.id)
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => cycleGenre(g.id)}
                  aria-pressed={inc ? 'true' : exc ? 'mixed' : 'false'}
                  className={pill(inc, exc ? 'border-white/20 bg-black/30 text-subtle line-through' : undefined)}
                >
                  {exc ? <Ban className="h-3 w-3 text-rose-soft" /> : <span aria-hidden="true">{g.emoji}</span>}
                  {g.name}
                </button>
              )
            })}
          </div>
          {included.size >= 2 && (
            <div className="mt-3 inline-flex rounded-full bg-white/5 p-1 text-xs">
              {(
                [
                  ['and', 'Precisa ter todos'],
                  ['or', 'Qualquer um deles'],
                ] as const
              ).map(([mode, label]) => {
                const active = (filters.genreMode ?? 'and') === mode
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChange({ ...filters, genreMode: mode === 'and' ? undefined : 'or' })}
                    className={cn('rounded-full px-3 py-1 transition', active ? 'bg-rose-deep text-white' : 'text-muted hover:text-ink')}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          )}
        </Group>

        <Group title="Temas" hint="assuntos e estilos">
          <TagPicker
            selectedIds={filters.tags ?? []}
            onSelect={(t) => {
              const next = new Map(labels)
              next.set(t.id, t.name)
              onChange({ ...filters, tags: [...(filters.tags ?? []), t.id] }, next)
            }}
          />
          {Boolean(filters.tags?.length) && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {filters.tags!.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChange({ ...filters, tags: filters.tags!.filter((x) => x !== id) })}
                  className={pill(true)}
                >
                  #{labels.get(id) ?? id} <X className="h-3 w-3" />
                </button>
              ))}
              {filters.tags!.length > 1 && <span className="self-center text-xs text-subtle">(qualquer um dos temas)</span>}
            </div>
          )}
        </Group>

        <Group title="País de origem">
          <div className="flex flex-wrap gap-1.5">
            {FEATURED_COUNTRIES.map((c) => (
              <button key={c.code} type="button" onClick={() => toggleCountry(c.code)} className={pill(countries.has(c.code))}>
                <Flag code={c.code} className="h-3 w-4" /> {c.name}
              </button>
            ))}
          </div>
        </Group>
      </div>

      <div className="space-y-7">
        <Group title="Streaming" hint="vazio = usa “Só nos nossos streamings”">
          <StreamingPicker
            size="sm"
            initialCount={10}
            selected={filters.providers ?? []}
            onToggle={(id) => {
              const set = new Set(filters.providers ?? [])
              if (set.has(id)) set.delete(id)
              else set.add(id)
              onChange({ ...filters, providers: [...set] })
            }}
          />
        </Group>

        <Group title="Época">
          <div className="flex flex-wrap gap-1.5">
            {DECADES.map((d) => (
              <button
                key={d.label}
                type="button"
                onClick={() =>
                  onChange(
                    decadeActive(d)
                      ? { ...filters, yearFrom: undefined, yearTo: undefined }
                      : { ...filters, yearFrom: d.from, yearTo: d.to },
                  )
                }
                className={pill(decadeActive(d))}
              >
                {d.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-subtle">
            <span>De</span>
            <YearInput value={filters.yearFrom} onCommit={(v) => onChange({ ...filters, yearFrom: v })} />
            <span>até</span>
            <YearInput value={filters.yearTo} onCommit={(v) => onChange({ ...filters, yearTo: v })} />
          </div>
        </Group>

        <Group title="Nota mínima do público">
          <div className="flex flex-wrap gap-1.5">
            {RATINGS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onChange({ ...filters, minRating: r || undefined })}
                className={pill((filters.minRating ?? 0) === r)}
              >
                {r ? `★ ${String(r).replace('.', ',')}+` : 'Qualquer nota'}
              </button>
            ))}
          </div>
        </Group>

        <Group title="Duração">
          <div className="flex flex-wrap gap-1.5">
            {RUNTIMES.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() =>
                  onChange(
                    runtimeActive(r)
                      ? { ...filters, runtimeMin: undefined, runtimeMax: undefined }
                      : { ...filters, runtimeMin: r.min, runtimeMax: r.max },
                  )
                }
                className={pill(runtimeActive(r))}
              >
                {r.label}
              </button>
            ))}
          </div>
        </Group>

        <div className="grid gap-7 sm:grid-cols-2">
          <Group title="Idioma original">
            <select
              aria-label="Idioma original"
              value={filters.language ?? ''}
              onChange={(e) => onChange({ ...filters, language: e.target.value || undefined })}
              className="h-10 w-full rounded-full border border-white/12 bg-wine-800 px-3 text-sm outline-none focus:border-rose-soft/60"
            >
              <option value="">Qualquer idioma</option>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </Group>
          <Group title="Fama">
            <button
              type="button"
              onClick={() =>
                onChange(
                  hidden
                    ? { ...filters, maxVotes: undefined, minVotes: undefined }
                    : { ...filters, maxVotes: 3000, minVotes: 100, minRating: filters.minRating ?? 7 },
                )
              }
              className={pill(hidden)}
              title="Bem avaliados, mas com poucos votos"
            >
              💎 Só joias escondidas
            </button>
          </Group>
        </div>
      </div>
    </div>
  )
}

/** Campo de ano que só aplica ao sair do campo/apertar Enter (não recarrega a cada tecla). */
function YearInput({ value, onCommit }: { value?: number; onCommit: (v: number | undefined) => void }) {
  return (
    <input
      key={value ?? 'vazio'}
      type="number"
      inputMode="numeric"
      min={1900}
      max={2100}
      placeholder="ano"
      defaultValue={value ?? ''}
      onBlur={(e) => commit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit(e.currentTarget.value)
      }}
      className="h-9 w-20 rounded-full border border-white/12 bg-white/[0.06] px-3 text-sm text-ink outline-none focus:border-rose-soft/60"
    />
  )

  function commit(raw: string) {
    const n = Number.parseInt(raw, 10)
    const next = Number.isFinite(n) && n >= 1900 && n <= 2100 ? n : undefined
    if (next !== value) onCommit(next)
  }
}

export function runtimeLabel(min?: number, max?: number): string {
  if (max) return `até ${formatRuntime(max)}`
  if (min) return `mais de ${formatRuntime(min)}`
  return ''
}
