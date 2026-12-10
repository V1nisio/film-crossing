'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ArrowLeft, RefreshCw, RotateCcw } from 'lucide-react'
import { LoveLoader } from '@/components/cross/LoveLoader'
import { PrefToggles, usePreferenceParams } from '@/components/filters/PrefToggles'
import { MovieCard, MovieGrid } from '@/components/movie/MovieCard'
import { Roulette } from '@/components/Roulette'
import { buttonClasses, EmptyState, ErrorBox } from '@/components/ui'
import { EPOCAS, ORIGENS, TEMPOS, VIBES, type AssistantAnswers, type Option } from '@/data/assistant'
import { useApi } from '@/lib/client/useApi'
import type { ScoredMovie } from '@/lib/types'
import { cn } from '@/lib/utils'

type Key = keyof AssistantAnswers

const STEPS: { key: Key; question: string; options: Option<string>[] }[] = [
  { key: 'vibe', question: 'Qual é a vibe de hoje?', options: VIBES },
  { key: 'tempo', question: 'Quanto tempo vocês têm?', options: TEMPOS },
  { key: 'epoca', question: 'De que época?', options: EPOCAS },
  { key: 'origem', question: 'De onde?', options: ORIGENS },
]

const PHRASES = ['Lendo a mente de vocês…', 'Separando os candidatos…', 'Fugindo dos filmes óbvios…', 'Quase lá…']

export function AssistenteClient() {
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const [seed, setSeed] = useState(1)

  const answers: Partial<Record<Key, string>> = {}
  for (const s of STEPS) {
    const v = sp.get(s.key)
    if (v && s.options.some((o) => o.id === v)) answers[s.key] = v
  }
  const stepIndex = STEPS.findIndex((s) => !answers[s.key])
  const complete = stepIndex === -1

  function setAnswer(key: Key | null, value: string | null, extra?: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString())
    if (key) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    for (const [k, v] of Object.entries(extra ?? {})) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  const pref = usePreferenceParams()
  const params = new URLSearchParams(pref.params)
  for (const s of STEPS) if (answers[s.key]) params.set(s.key, answers[s.key]!)
  params.set('seed', String(seed))
  const { data, loading, error, reload } = useApi<{ results: ScoredMovie[] }>(complete ? `/api/assistente?${params}` : null)

  if (!complete) {
    const step = STEPS[stepIndex]
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div
            className="flex gap-1.5"
            role="progressbar"
            aria-label="Progresso"
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-valuenow={stepIndex + 1}
            aria-valuetext={`Pergunta ${stepIndex + 1} de ${STEPS.length}`}
          >
            {STEPS.map((s, i) => (
              <span
                key={s.key}
                className={cn('h-1.5 rounded-full transition-all', i < stepIndex ? 'w-8 bg-rose-brand' : i === stepIndex ? 'w-12 bg-rose-soft' : 'w-8 bg-white/15')}
              />
            ))}
          </div>
          {stepIndex > 0 && (
            <button
              type="button"
              onClick={() => setAnswer(STEPS[stepIndex - 1].key, null)}
              className="inline-flex items-center gap-1 text-sm text-subtle hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" /> Voltar
            </button>
          )}
        </div>
        <h2 key={step.key} className="animate-fade-up font-display text-3xl sm:text-4xl">
          {step.question}
        </h2>
        <div className={cn('mt-6 grid gap-3', step.options.length > 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2')}>
          {step.options.map((o, i) => (
            <button
              key={`${step.key}-${o.id}`}
              type="button"
              onClick={() => {
                if (stepIndex === STEPS.length - 1) setSeed(Math.floor(Math.random() * 1_000_000))
                setAnswer(step.key, o.id)
              }}
              className="glass group flex flex-col items-start rounded-3xl p-4 text-left transition duration-200 hover:-translate-y-1 hover:border-rose-soft/40 hover:bg-white/10 animate-fade-up sm:p-5"
              style={{ animationDelay: `${i * 35}ms` }}
            >
              <span className="text-3xl transition-transform duration-300 group-hover:scale-110" aria-hidden="true">
                {o.emoji}
              </span>
              <span className="mt-3 font-semibold">{o.label}</span>
              <span className="mt-0.5 text-xs text-subtle">{o.hint}</span>
            </button>
          ))}
        </div>
        <div className="mt-8">
          <PrefToggles />
        </div>
      </div>
    )
  }

  const summary = STEPS.map((s) => s.options.find((o) => o.id === answers[s.key])).filter(Boolean) as Option<string>[]
  const results = data?.results ?? []

  return (
    <div className="space-y-8">
      <div className="glass flex flex-col gap-4 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {summary.map((o, i) => (
            <button
              key={STEPS[i].key}
              type="button"
              onClick={() => setAnswer(STEPS[i].key, null)}
              title="Trocar esta resposta"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-sm text-muted transition hover:bg-white/10 hover:text-ink"
            >
              <span aria-hidden="true">{o.emoji}</span> {o.short ?? o.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setSeed((s) => s + 1)} className={buttonClasses('glass', 'sm')} disabled={loading}>
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} /> Outras sugestões
          </button>
          <button
            type="button"
            onClick={() => setAnswer(null, null, { vibe: null, tempo: null, epoca: null, origem: null })}
            className={buttonClasses('ghost', 'sm')}
          >
            <RotateCcw className="h-4 w-4" /> Recomeçar
          </button>
        </div>
      </div>

      <PrefToggles />

      {loading && <LoveLoader phrases={PHRASES} />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && !loading && (
        <>
          {results.length ? (
            <>
              <Roulette key={seed} movies={results.map((r) => r.movie)} />
              <section>
                <h2 className="mb-4 font-display text-2xl">Sugestões pra hoje</h2>
                <MovieGrid>
                  {results.map((r) => (
                    <MovieCard key={r.movie.id} movie={r.movie} />
                  ))}
                </MovieGrid>
              </section>
            </>
          ) : (
            <EmptyState emoji="🥲" title="Nada com essa combinação">
              Tentem trocar alguma resposta ou desligar “Só nos nossos streamings”.
            </EmptyState>
          )}
        </>
      )}
    </div>
  )
}
