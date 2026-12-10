'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Clock, FlaskConical, Heart, Star } from 'lucide-react'
import { HeartButton } from '@/components/movie/HeartButton'
import { Poster } from '@/components/movie/Poster'
import { ProviderBadges } from '@/components/movie/ProviderBadges'
import { Flag } from '@/components/movie/Flag'
import { Chip, type ChipTone } from '@/components/ui'
import { genreName } from '@/data/genres'
import { useStreamings } from '@/lib/client/stores'
import type { MovieDetails, Reason, ScoredMovie, ScoreParts } from '@/lib/types'
import { cn, formatRating, formatRuntime, matchLabel } from '@/lib/utils'

const SIDE_TONES: ChipTone[] = ['a', 'b', 'rose', 'default']

function toneOf(side: Reason['side'], refsCount: number): ChipTone {
  if (side === 'all') return 'all'
  if (refsCount === 1) return 'rose'
  return SIDE_TONES[side] ?? 'default'
}

const KIND_ICON: Partial<Record<Reason['kind'], string>> = {
  style: '✨',
  tag: '#',
  people: '🎬',
  signal: '💬',
  origin: '🌍',
  era: '📅',
}

export function ReasonChips({ reasons, refsCount }: { reasons: Reason[]; refsCount: number }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {reasons.map((r, i) => (
        <Chip key={`${r.kind}-${r.label}-${i}`} tone={toneOf(r.side, refsCount)}>
          {KIND_ICON[r.kind] && <span aria-hidden="true">{KIND_ICON[r.kind]}</span>}
          {r.label}
        </Chip>
      ))}
    </div>
  )
}

function Bar({ label, value, tone }: { label: string; value: number; tone: 'a' | 'b' | 'rose' }) {
  const color = tone === 'a' ? 'bg-side-a' : tone === 'b' ? 'bg-side-b' : 'bg-rose-brand'
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-24 truncate text-subtle sm:w-28" title={label}>
        {label}
      </span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
        <span className={cn('block h-full rounded-full', color)} style={{ width: `${value}%` }} />
      </span>
      <span className="w-9 text-right font-semibold tabular-nums text-muted">{value}%</span>
    </div>
  )
}

const PART_LABELS: { key: keyof ScoreParts; label: string }[] = [
  { key: 'genres', label: 'Gênero' },
  { key: 'tags', label: 'Temas' },
  { key: 'style', label: 'Estilo' },
  { key: 'era', label: 'Época' },
  { key: 'origin', label: 'Origem' },
  { key: 'runtime', label: 'Duração' },
  { key: 'signals', label: 'Sinais (bônus)' },
]

function Breakdown({ result, refs }: { result: ScoredMovie; refs: MovieDetails[] }) {
  return (
    <div className="mt-3 overflow-x-auto rounded-2xl bg-black/25 p-3 text-xs" tabIndex={0} role="region" aria-label="Cálculo da compatibilidade">
      <table className="w-full min-w-[18rem] border-separate border-spacing-y-1">
        <thead>
          <tr className="text-left text-subtle">
            <th className="font-medium">Dimensão</th>
            {refs.map((r, i) => (
              <th key={r.id} className={cn('font-medium', refs.length > 1 && (i === 0 ? 'text-side-a' : 'text-side-b'))}>
                vs {r.title.length > 16 ? `${r.title.slice(0, 15)}…` : r.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {PART_LABELS.map(({ key, label }) => (
            <tr key={key}>
              <td className="pr-3 text-muted">{label}</td>
              {result.perRef.map((p) => (
                <td key={p.refId} className="pr-3">
                  {p.parts[key].toFixed(2)}
                </td>
              ))}
            </tr>
          ))}
          <tr className="font-semibold text-ink">
            <td className="pr-3">Semelhança</td>
            {result.perRef.map((p) => (
              <td key={p.refId} className="pr-3">
                {p.similarity.toFixed(2)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="mt-2 text-subtle">
        Qualidade (nota + votos): <span className="text-muted">{result.quality.toFixed(2)}</span> · Pontuação final:{' '}
        <span className="font-semibold text-gold">{result.score.toFixed(3)}</span>
        {refs.length > 1 && ' · cruzamento por média geométrica (precisa agradar os dois)'}
      </p>
    </div>
  )
}

/** Card de resultado do Cruzador / Parecidos, com explicação e compatibilidade. */
export function ResultCard({ result, refs, rank }: { result: ScoredMovie; refs: MovieDetails[]; rank: number }) {
  const [showMath, setShowMath] = useState(false)
  const { ids } = useStreamings()
  const m = result.movie
  const subscription = [...(m.watch?.flatrate ?? []), ...(m.watch?.free ?? []), ...(m.watch?.ads ?? [])]
  const isTwo = refs.length >= 2

  return (
    <article
      className={cn(
        'glass group relative flex gap-4 rounded-3xl p-3 transition duration-300 hover:border-rose-soft/30 sm:gap-5 sm:p-4 animate-fade-up',
        result.outsideProviders && 'opacity-80',
      )}
      style={{ animationDelay: `${Math.min(rank, 10) * 40}ms` }}
    >
      <div className="relative w-24 shrink-0 sm:w-32">
        <Link href={`/filme/${m.id}`} className="block aspect-[2/3] overflow-hidden rounded-2xl ring-1 ring-white/10" prefetch={false}>
          <Poster title={m.title} year={m.year} path={m.posterPath} size="w342" />
        </Link>
        <span className="absolute -left-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-wine-950 text-xs font-bold text-rose-soft ring-1 ring-rose-brand/40">
          {rank}
        </span>
        <HeartButton movie={m} size="sm" className="absolute bottom-1.5 right-1.5" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/filme/${m.id}`} className="hover:text-rose-soft" prefetch={false}>
              <h3 className="font-display text-xl leading-tight sm:text-2xl">{m.title}</h3>
            </Link>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
              {m.year && <span>{m.year}</span>}
              {m.runtime ? (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {formatRuntime(m.runtime)}
                </span>
              ) : null}
              {m.countries?.slice(0, 2).map((c) => (
                <span key={c.code} className="inline-flex items-center gap-1">
                  <Flag code={c.code} className="h-3 w-4" /> {c.name}
                </span>
              ))}
              {m.rating > 0 && (
                <span className="inline-flex items-center gap-1 text-gold">
                  <Star className="h-3 w-3 fill-gold" /> {formatRating(m.rating)}
                </span>
              )}
              <span>{m.genreIds.slice(0, 3).map(genreName).join(' · ')}</span>
            </p>
          </div>
          <div className="hidden shrink-0 flex-col items-center sm:flex" title={matchLabel(result.match)}>
            <div className="relative grid h-16 w-16 place-items-center">
              <Heart className="absolute inset-0 h-16 w-16 fill-rose-brand/20 text-rose-brand/60" />
              <span className="relative text-sm font-bold text-ink">{result.match}%</span>
            </div>
            <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-soft">{matchLabel(result.match)}</span>
          </div>
        </div>

        <p className="mt-2 text-sm italic text-ink/90">{result.summary}</p>

        {isTwo && result.perRef.length >= 2 && (
          <div className="mt-3 max-w-md space-y-1">
            <Bar label={refs[0].title} value={result.perRef[0].match} tone="a" />
            <Bar label={refs[1].title} value={result.perRef[1].match} tone="b" />
          </div>
        )}

        <div className="mt-3">
          <ReasonChips reasons={result.reasons} refsCount={refs.length} />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {subscription.length > 0 ? (
            <ProviderBadges providers={subscription} highlight={new Set(ids)} max={5} />
          ) : (
            <span className="text-xs text-subtle">Sem streaming por assinatura no momento</span>
          )}
          {result.outsideProviders && <Chip tone="muted">fora dos seus streamings</Chip>}
          <span className="sm:hidden">
            <Chip tone="rose">
              {result.match}% · {matchLabel(result.match)}
            </Chip>
          </span>
          <button
            type="button"
            onClick={() => setShowMath((v) => !v)}
            className="ml-auto inline-flex items-center gap-1 text-xs text-subtle hover:text-ink"
            aria-expanded={showMath}
          >
            <FlaskConical className="h-3.5 w-3.5" /> {showMath ? 'Esconder cálculo' : 'Ver cálculo'}
          </button>
        </div>
        {showMath && <Breakdown result={result} refs={refs} />}
      </div>
    </article>
  )
}
