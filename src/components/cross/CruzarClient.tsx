'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ArrowLeftRight, Heart, Shuffle } from 'lucide-react'
import { PrefToggles, usePreferenceParams } from '@/components/filters/PrefToggles'
import { EmptyState, ErrorBox } from '@/components/ui'
import { fetchJson, useApi } from '@/lib/client/useApi'
import type { BlendResult, Movie } from '@/lib/types'
import { clamp, cn, formatMs } from '@/lib/utils'
import { DnaPanel } from './DnaPanel'
import { LoveLoader } from './LoveLoader'
import { MoviePicker } from './MoviePicker'
import { ResultCard } from './ResultCard'
import { useMovie } from './useMovie'
import { WeightsLab } from './WeightsLab'

/** Casais de filmes para testar com um clique. */
const EXAMPLES: { a: string; ay: number; b: string; by: number; label: string }[] = [
  { a: 'Interestelar', ay: 2014, b: 'Questão de Tempo', by: 2013, label: 'Interestelar + Questão de Tempo' },
  { a: 'La La Land', ay: 2016, b: 'O Fabuloso Destino de Amélie Poulain', by: 2001, label: 'La La Land + Amélie' },
  { a: 'Parasita', ay: 2019, b: 'Entre Facas e Segredos', by: 2019, label: 'Parasita + Entre Facas e Segredos' },
  { a: 'Barbie', ay: 2023, b: 'Oppenheimer', by: 2023, label: 'Barbie + Oppenheimer' },
  { a: 'A Viagem de Chihiro', ay: 2001, b: 'Antes do Amanhecer', by: 1995, label: 'Chihiro + Antes do Amanhecer' },
  { a: 'Up: Altas Aventuras', ay: 2009, b: 'Central do Brasil', by: 1998, label: 'Up + Central do Brasil' },
]

async function findMovie(title: string, year: number): Promise<Movie | null> {
  const { results } = await fetchJson<{ results: Movie[] }>(`/api/buscar?q=${encodeURIComponent(title)}&ano=${year}`)
  return results[0] ?? null
}

export function CruzarClient() {
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const aId = Number.parseInt(sp.get('a') ?? '', 10) || null
  const bId = Number.parseInt(sp.get('b') ?? '', 10) || null
  const balanceParam = clamp(Number.parseFloat(sp.get('balanco') ?? '0.5') || 0.5, 0, 1)
  const weights = sp.get('pesos') ?? ''

  const [known, setKnown] = useState<Record<number, Movie>>({})
  const [balance, setBalance] = useState(balanceParam)
  const [syncedParam, setSyncedParam] = useState(balanceParam)
  const [exampleLoading, setExampleLoading] = useState(false)
  const [exampleError, setExampleError] = useState<string | null>(null)

  // Se a URL mudar por fora (voltar/avançar do navegador), o slider acompanha.
  if (syncedParam !== balanceParam) {
    setSyncedParam(balanceParam)
    setBalance(balanceParam)
  }

  const a = useMovie(aId, aId ? known[aId] : null)
  const b = useMovie(bId, bId ? known[bId] : null)

  function setParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k)
      else next.set(k, v)
    }
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  // O slider muda na hora; a URL (e o recálculo) só depois que a pessoa solta.
  useEffect(() => {
    if (Math.abs(balance - balanceParam) < 0.001) return
    const t = setTimeout(() => {
      const next = new URLSearchParams(window.location.search)
      next.set('balanco', balance.toFixed(2))
      router.replace(`${window.location.pathname}?${next}`, { scroll: false })
    }, 450)
    return () => clearTimeout(t)
  }, [balance, balanceParam, router])

  const pref = usePreferenceParams()
  const apiParams = new URLSearchParams(pref.params)
  if (aId && bId) {
    apiParams.set('ids', `${aId},${bId}`)
    apiParams.set('balanco', balanceParam.toFixed(2))
    if (weights) apiParams.set('pesos', weights)
  }
  const url = aId && bId && aId !== bId ? `/api/cruzar?${apiParams}` : null
  const { data, loading, error, reload } = useApi<BlendResult>(url)

  function select(side: 'a' | 'b', m: Movie) {
    setKnown((k) => ({ ...k, [m.id]: m }))
    setParams({ [side]: String(m.id) })
  }

  async function runExample(ex: (typeof EXAMPLES)[number]) {
    setExampleLoading(true)
    setExampleError(null)
    try {
      const [ma, mb] = await Promise.all([findMovie(ex.a, ex.ay), findMovie(ex.b, ex.by)])
      if (ma && mb) {
        setKnown((k) => ({ ...k, [ma.id]: ma, [mb.id]: mb }))
        setBalance(0.5)
        setParams({ a: String(ma.id), b: String(mb.id), balanco: null })
      } else {
        setExampleError(`Não achamos “${!ma ? ex.a : ex.b}” no catálogo. Escolham os filmes pela busca.`)
      }
    } catch (err) {
      setExampleError(err instanceof Error ? err.message : 'Não deu para carregar o exemplo.')
    } finally {
      setExampleLoading(false)
    }
  }

  const titleA = a.movie?.title ?? 'Filme 1'
  const titleB = b.movie?.title ?? 'Filme 2'

  return (
    <div className="space-y-8">
      {/* --------------------------- Seletores --------------------------- */}
      <div className="relative grid grid-cols-1 items-stretch gap-6 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-4">
        <MoviePicker
          tone="a"
          label="Filme 1"
          movie={a.movie}
          loading={a.loading}
          onSelect={(m) => select('a', m)}
          onClear={() => setParams({ a: null })}
          excludeIds={bId ? [bId] : undefined}
        />
        <div className="flex items-center justify-center md:flex-col">
          <div className="bg-love grid h-14 w-14 place-items-center rounded-full shadow-[0_0_40px_rgba(255,92,138,0.55)]">
            <Heart className={cn('h-6 w-6 fill-white text-white', loading && 'animate-heartbeat')} />
          </div>
          <button
            type="button"
            onClick={() => setParams({ a: bId ? String(bId) : null, b: aId ? String(aId) : null })}
            className="ml-3 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs text-subtle hover:bg-white/5 hover:text-ink md:ml-0 md:mt-3"
            title="Trocar os lados"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> Inverter
          </button>
        </div>
        <MoviePicker
          tone="b"
          label="Filme 2"
          movie={b.movie}
          loading={b.loading}
          onSelect={(m) => select('b', m)}
          onClear={() => setParams({ b: null })}
          excludeIds={aId ? [aId] : undefined}
        />
      </div>

      {/* ---------------------------- Controles ---------------------------- */}
      <div className="glass space-y-5 rounded-3xl p-5">
        <div>
          <div className="mb-2 flex items-center justify-between gap-3 text-xs font-semibold">
            <span className="truncate text-side-a">Mais {titleA}</span>
            <span className="shrink-0 text-subtle">
              {Math.abs(balance - 0.5) < 0.05 ? 'meio a meio 💞' : balance < 0.5 ? '← puxando pro 1' : 'puxando pro 2 →'}
            </span>
            <span className="truncate text-right text-side-b">Mais {titleB}</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={0.95}
            step={0.05}
            value={balance}
            onChange={(e) => setBalance(Number(e.target.value))}
            className="love-range w-full"
            aria-label="Equilíbrio entre os dois filmes"
          />
        </div>
        <PrefToggles />
      </div>

      <WeightsLab value={weights} onApply={(w) => setParams({ pesos: w || null })} />

      {/* ---------------------------- Resultados ---------------------------- */}
      {!url && (
        <EmptyState
          emoji="💞"
          title="Escolham os dois filmes"
          action={EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              disabled={exampleLoading}
              onClick={() => runExample(ex)}
              className="glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-muted transition hover:border-rose-soft/40 hover:text-ink disabled:opacity-50"
            >
              <Shuffle className="h-3.5 w-3.5 text-rose-soft" /> {ex.label}
            </button>
          ))}
        >
          Cada um escolhe um filme que ama. O algoritmo compara gêneros, temas, estilo, época e origem, e acha filmes
          que agradem os dois ao mesmo tempo. Sem ideia? Testem um destes:
          {exampleError && <span className="mt-3 block text-rose-soft">{exampleError}</span>}
        </EmptyState>
      )}

      {url && loading && <LoveLoader />}
      {url && error && <ErrorBox message={error} onRetry={reload} />}

      {url && data && !loading && (
        <div className="space-y-6">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-subtle">O ship desse casal</p>
            <p className="mt-1 font-display text-4xl italic text-gradient sm:text-5xl">#{data.ship}</p>
            <p className="mt-2 text-xs text-subtle">
              {data.meta.candidates} candidatos analisados · {data.meta.detailed} examinados a fundo · {formatMs(data.meta.ms)}
            </p>
          </div>

          <DnaPanel result={data} />

          {data.meta.notice && (
            <p className="rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-gold">{data.meta.notice}</p>
          )}

          {data.results.length ? (
            <div className="space-y-4">
              {data.results.map((r, i) => (
                <ResultCard key={r.movie.id} result={r} refs={data.refs} rank={i + 1} />
              ))}
            </div>
          ) : (
            <EmptyState emoji="🥲" title="Não achamos nada desta vez">
              Tentem desligar o filtro de streamings ou trocar um dos filmes.
            </EmptyState>
          )}
        </div>
      )}
    </div>
  )
}
