'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { PrefToggles } from '@/components/filters/PrefToggles'
import { Flag } from '@/components/movie/Flag'
import { useProviders } from '@/components/StreamingPicker'
import { COUNTRY_BY_CODE } from '@/data/countries'
import { genreName } from '@/data/genres'
import { activeFilterCount, filtersFromParams, filtersToParams, SORT_OPTIONS, type DiscoverFilters, type SortKey } from '@/lib/filters'
import { cn, languageName, regionName } from '@/lib/utils'
import { DiscoverResults } from './DiscoverResults'
import { DECADES, FilterPanel, runtimeLabel } from './FilterPanel'

const PRESETS: { label: string; flag?: string; filters: DiscoverFilters }[] = [
  { label: '💘 Romances nota alta', filters: { genres: [10749], sort: 'avaliacao', minVotes: 500 } },
  { label: '😍 Comédias românticas', filters: { genres: [10749, 35], sort: 'popularidade' } },
  { label: 'Coreia do Sul', flag: 'KR', filters: { countries: ['KR'], sort: 'avaliacao', minVotes: 150 } },
  { label: '🥐 Amor à francesa', filters: { countries: ['FR'], genres: [10749], sort: 'avaliacao', minVotes: 100 } },
  { label: '💚 Nacionais', filters: { countries: ['BR'], sort: 'popularidade' } },
  { label: '🎞️ Clássicos', filters: { yearTo: 1979, sort: 'avaliacao', minVotes: 300 } },
  { label: '⏱️ Até 1h30', filters: { runtimeMin: 60, runtimeMax: 90, sort: 'popularidade', minRating: 6.5 } },
  { label: '💎 Joias escondidas', filters: { minRating: 7.2, minVotes: 100, maxVotes: 3000, sort: 'avaliacao' } },
  { label: '🆕 Mais recentes', filters: { sort: 'recentes', minVotes: 50 } },
]

const isNumericId = (id: string) => /^\d+$/.test(id)

export function ExplorarClient() {
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const [panelOpen, setPanelOpen] = useState(false)
  const { providers } = useProviders()

  const filters = filtersFromParams(new URLSearchParams(sp.toString()))
  delete filters.page
  const names = (sp.get('temas') ?? '').split('|')
  const labels = new Map((filters.tags ?? []).map((id, i) => [id, names[i] || (isNumericId(id) ? `tema ${id}` : id)]))

  function apply(next: DiscoverFilters, newLabels: Map<string, string> = labels) {
    const params = filtersToParams({ ...next, page: undefined })
    if (next.tags?.length) params.set('temas', next.tags.map((id) => newLabels.get(id) ?? '').join('|'))
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  const count = activeFilterCount(filters) + (filters.providers?.length ? 1 : 0)
  const chips = activeChips(filters, labels, providers)
  const presetActive = (p: DiscoverFilters) => filtersToParams(p).toString() === filtersToParams(filters).toString()

  return (
    <div className="space-y-6">
      {/* Atalhos */}
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => apply(presetActive(p.filters) ? {} : p.filters)}
            className={cn(
              'shrink-0 rounded-full border px-3.5 py-2 text-sm transition',
              presetActive(p.filters)
                ? 'border-rose-brand bg-rose-brand/20 text-ink'
                : 'border-white/10 bg-white/[0.04] text-muted hover:border-white/25 hover:text-ink',
            )}
          >
            {p.flag && <Flag code={p.flag} className="mr-1.5 h-3 w-4 -translate-y-px" />}
            {p.label}
          </button>
        ))}
      </div>

      {/* Barra de ferramentas */}
      <div className="glass flex flex-col gap-4 rounded-3xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            aria-expanded={panelOpen}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition',
              panelOpen ? 'bg-rose-brand text-white' : 'bg-white/10 text-ink hover:bg-white/15',
            )}
          >
            <SlidersHorizontal className="h-4 w-4" /> Filtros
            {count > 0 && (
              <span className={cn('grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px]', panelOpen ? 'bg-white text-rose-deep' : 'bg-rose-brand text-white')}>
                {count}
              </span>
            )}
            <ChevronDown className={cn('h-4 w-4 transition-transform', panelOpen && 'rotate-180')} />
          </button>
          <label className="relative">
            <span className="sr-only">Ordenar por</span>
            <select
              value={filters.sort ?? 'popularidade'}
              onChange={(e) => apply({ ...filters, sort: e.target.value as SortKey })}
              className="h-10 appearance-none rounded-full border border-white/12 bg-wine-800 pl-4 pr-9 text-sm outline-none focus:border-rose-soft/60"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          </label>
        </div>
        <PrefToggles />
      </div>

      {panelOpen && (
        <div className="animate-fade-up">
          <FilterPanel filters={filters} labels={labels} onChange={apply} />
        </div>
      )}

      {/* Filtros ativos */}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => apply(c.remove())}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-brand/40 bg-rose-brand/10 px-3 py-1.5 text-xs font-medium text-rose-soft transition hover:bg-rose-brand/20"
              aria-label={`Remover filtro ${c.label}`}
            >
              {c.icon}
              {c.label}
              <X className="h-3 w-3" />
            </button>
          ))}
          <button type="button" onClick={() => apply({ sort: filters.sort })} className="text-xs text-subtle underline-offset-2 hover:text-ink hover:underline">
            Limpar filtros
          </button>
        </div>
      )}

      <DiscoverResults filters={filters} />
    </div>
  )

  /** Lista os filtros ativos como "chips" removíveis. */
  function activeChips(f: DiscoverFilters, tagLabels: Map<string, string>, provs: { id: number; name: string }[]) {
    const out: { key: string; label: string; icon?: React.ReactNode; remove: () => DiscoverFilters }[] = []
    for (const g of f.genres ?? []) out.push({ key: `g${g}`, label: genreName(g), remove: () => ({ ...f, genres: f.genres!.filter((x) => x !== g) }) })
    for (const g of f.excludeGenres ?? [])
      out.push({ key: `x${g}`, label: `sem ${genreName(g).toLowerCase()}`, remove: () => ({ ...f, excludeGenres: f.excludeGenres!.filter((x) => x !== g) }) })
    for (const t of f.tags ?? [])
      out.push({ key: `t${t}`, label: `#${tagLabels.get(t) ?? t}`, remove: () => ({ ...f, tags: f.tags!.filter((x) => x !== t) }) })
    for (const c of f.countries ?? [])
      out.push({
        key: `c${c}`,
        label: COUNTRY_BY_CODE.get(c)?.name ?? regionName(c),
        icon: <Flag code={c} className="h-3 w-4" />,
        remove: () => ({ ...f, countries: f.countries!.filter((x) => x !== c) }),
      })
    for (const p of f.providers ?? [])
      out.push({
        key: `p${p}`,
        label: provs.find((x) => x.id === p)?.name ?? `streaming ${p}`,
        remove: () => ({ ...f, providers: f.providers!.filter((x) => x !== p) }),
      })
    if (f.language) out.push({ key: 'lang', label: `em ${languageName(f.language).toLowerCase()}`, remove: () => ({ ...f, language: undefined }) })
    if (f.yearFrom || f.yearTo) {
      const decade = DECADES.find((d) => d.from === f.yearFrom && d.to === f.yearTo)
      const label = decade
        ? decade.label
        : f.yearFrom && f.yearTo
          ? `${f.yearFrom}–${f.yearTo}`
          : f.yearFrom
            ? `desde ${f.yearFrom}`
            : `até ${f.yearTo}`
      out.push({ key: 'years', label, remove: () => ({ ...f, yearFrom: undefined, yearTo: undefined }) })
    }
    if (f.minRating) out.push({ key: 'rating', label: `nota ${String(f.minRating).replace('.', ',')}+`, remove: () => ({ ...f, minRating: undefined }) })
    if (f.runtimeMin || f.runtimeMax)
      out.push({ key: 'runtime', label: runtimeLabel(f.runtimeMin, f.runtimeMax), remove: () => ({ ...f, runtimeMin: undefined, runtimeMax: undefined }) })
    if (f.maxVotes) out.push({ key: 'hidden', label: 'joias escondidas', remove: () => ({ ...f, maxVotes: undefined, minVotes: undefined }) })
    return out
  }
}
