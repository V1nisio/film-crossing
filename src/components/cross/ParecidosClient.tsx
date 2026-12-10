'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import Link from 'next/link'
import { HeartHandshake } from 'lucide-react'
import { PrefToggles, usePreferenceParams } from '@/components/filters/PrefToggles'
import { buttonClasses, EmptyState, ErrorBox } from '@/components/ui'
import { useApi } from '@/lib/client/useApi'
import { formatMs } from '@/lib/utils'
import type { Movie, SimilarResult } from '@/lib/types'
import { LoveLoader } from './LoveLoader'
import { MoviePicker } from './MoviePicker'
import { ResultCard } from './ResultCard'
import { useMovie } from './useMovie'
import { WeightsLab } from './WeightsLab'

const PHRASES = [
  'Analisando a vibe do filme…',
  'Procurando primos cinematográficos…',
  'Comparando temas e estilo…',
  'Separando os melhores pra vocês…',
]

export function ParecidosClient() {
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const id = Number.parseInt(sp.get('id') ?? '', 10) || null
  const weights = sp.get('pesos') ?? ''
  const [known, setKnown] = useState<Movie | null>(null)
  const ref = useMovie(id, known)

  const pref = usePreferenceParams()
  const apiParams = new URLSearchParams(pref.params)
  if (id) apiParams.set('id', String(id))
  if (weights) apiParams.set('pesos', weights)
  const { data, loading, error, reload } = useApi<SimilarResult>(id ? `/api/parecidos?${apiParams}` : null)

  function setParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k)
      else next.set(k, v)
    }
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <MoviePicker
          tone="rose"
          label="Filme de referência"
          movie={ref.movie}
          loading={ref.loading}
          onSelect={(m) => {
            setKnown(m)
            setParams({ id: String(m.id) })
          }}
          onClear={() => setParams({ id: null })}
        />
        <div className="glass flex flex-col justify-center gap-4 rounded-3xl p-5">
          <PrefToggles />
          {ref.movie && (
            <Link href={`/cruzar?a=${ref.movie.id}`} className={buttonClasses('outline', 'sm', 'self-start')}>
              <HeartHandshake className="h-4 w-4 text-rose-soft" /> Cruzar {ref.movie.title} com outro filme
            </Link>
          )}
        </div>
      </div>

      <WeightsLab value={weights} onApply={(w) => setParams({ pesos: w || null })} />

      {!id && (
        <EmptyState emoji="✨" title="Qual filme vocês amaram?">
          Escolham um filme e a gente encontra outros com a mesma vibe — e explica o porquê de cada sugestão
          (gênero, temas, estilo, diretor, época…).
        </EmptyState>
      )}
      {id && loading && <LoveLoader phrases={PHRASES} />}
      {id && error && <ErrorBox message={error} onRetry={reload} />}
      {id && data && !loading && (
        <div className="space-y-4">
          <p className="text-xs text-subtle">
            {data.meta.candidates} candidatos analisados · {data.meta.detailed} examinados a fundo ·{' '}
            {formatMs(data.meta.ms)}
          </p>
          {data.meta.notice && (
            <p className="rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-gold">{data.meta.notice}</p>
          )}
          {data.results.map((r, i) => (
            <ResultCard key={r.movie.id} result={r} refs={[data.ref]} rank={i + 1} />
          ))}
          {!data.results.length && (
            <EmptyState emoji="🥲" title="Nada parecido por aqui">
              Tentem desligar o filtro de streamings.
            </EmptyState>
          )}
        </div>
      )}
    </div>
  )
}
