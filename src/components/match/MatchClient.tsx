'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Brain, Heart, HeartHandshake, Info, RotateCcw, Smartphone, Star, Undo2, X } from 'lucide-react'
import { useApp } from '@/components/AppProvider'
import { PrefToggles, usePreferenceParams } from '@/components/filters/PrefToggles'
import { MovieCard, MovieGrid } from '@/components/movie/MovieCard'
import { Poster } from '@/components/movie/Poster'
import { buttonClasses, EmptyState, ErrorBox, FloatingHearts } from '@/components/ui'
import { MOODS } from '@/data/moods'
import { couple, useCouple, useLists } from '@/lib/client/couple'
import { fetchJson } from '@/lib/client/useApi'
import { filtersToParams } from '@/lib/filters'
import { WISHLIST_ID, type MovieSnap, type ReactionValue } from '@/lib/sync/types'
import type { CardMovie, Movie, Paged } from '@/lib/types'
import { cn } from '@/lib/utils'
import { SwipeCard, type Vote } from './SwipeCard'

type Phase = 'setup' | 'loading' | 'p1' | 'handoff' | 'p2' | 'result'
type Votes = Record<number, Vote>

const DECK_SOURCES = [
  { id: 'alta', label: 'Em alta', emoji: '🔥', hint: 'O que todo mundo está vendo' },
  { id: 'surpresa', label: 'Surpresa', emoji: '🎲', hint: 'Filmes bem avaliados aleatórios' },
  { id: 'lista', label: 'Nossa lista', emoji: '💌', hint: 'Os que vocês salvaram' },
  { id: 'clima', label: 'Um clima', emoji: '🌙', hint: 'Escolham uma categoria' },
] as const
type DeckSource = (typeof DECK_SOURCES)[number]['id']

const SIZES = [10, 15, 20]

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function fromSaved(m: MovieSnap): CardMovie {
  return {
    id: m.id,
    source: m.source,
    title: m.title,
    originalTitle: m.title,
    year: m.year,
    releaseDate: null,
    overview: '',
    posterPath: m.posterPath,
    backdropPath: null,
    genreIds: m.genreIds,
    rating: m.rating,
    voteCount: 0,
    popularity: 0,
    originalLanguage: '',
  }
}

const voteScore = (v?: Vote) => (v === 'super' ? 2 : v === 'yes' ? 1 : 0)
const voteValue = (v: Vote): ReactionValue => (v === 'super' ? 2 : v === 'yes' ? 1 : -1)

export function MatchClient() {
  const { mode } = useApp()
  const { names, update } = useCouple()
  const { wishlist: want } = useLists()
  const pref = usePreferenceParams()

  const [phase, setPhase] = useState<Phase>('setup')
  const [source, setSource] = useState<DeckSource>('alta')
  const [moodSlug, setMoodSlug] = useState(MOODS[0].slug)
  const [size, setSize] = useState(15)
  const [deck, setDeck] = useState<CardMovie[]>([])
  const [pos, setPos] = useState(0)
  const [votes, setVotes] = useState<[Votes, Votes]>([{}, {}])
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const recorded = useRef(false)

  // A cada fase nova (carta, troca de celular, resultado), leva a tela para o topo do jogo.
  const area = useRef<HTMLDivElement>(null)
  const lastPhase = useRef(phase)
  useEffect(() => {
    if (lastPhase.current === phase) return
    lastPhase.current = phase
    area.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [phase])

  const myList = want.filter((m) => m.source === mode)

  // Fim de jogo: os votos de cada um viram "sinais de gosto" para o algoritmo do casal.
  useEffect(() => {
    if (phase !== 'result' || recorded.current) return
    recorded.current = true
    for (const [i, who] of (['a', 'b'] as const).entries()) {
      const items = deck
        .filter((m) => votes[i][m.id])
        .map((m) => ({ id: m.id, source: m.source, v: voteValue(votes[i][m.id]) }))
      couple.react(who, items)
    }
  }, [phase, deck, votes])
  const player = phase === 'p2' ? 1 : 0
  const playerName = player === 0 ? names.a : names.b

  async function start() {
    setError(null)
    setPhase('loading')
    try {
      let movies: CardMovie[] = []
      const extra = new URLSearchParams(pref.params)
      if (source === 'lista') {
        movies = myList.map(fromSaved)
      } else if (source === 'alta') {
        const { results } = await fetchJson<{ results: Movie[] }>('/api/tendencias')
        const excluded = new Set((extra.get('excluir') ?? '').split(',').map(Number))
        movies = results.filter((m) => !excluded.has(m.id))
      } else {
        const filters =
          source === 'clima'
            ? (MOODS.find((m) => m.slug === moodSlug) ?? MOODS[0]).filters
            : { minRating: 7, minVotes: 400, sort: 'avaliacao' as const, page: 1 + Math.floor(Math.random() * 5) }
        const params = filtersToParams(filters, extra)
        const page = await fetchJson<Paged<Movie>>(`/api/descobrir?${params}`)
        movies = page.results
        if (movies.length < size && page.totalPages > 1) {
          params.set('pagina', String((filters.page ?? 1) + 1))
          const more = await fetchJson<Paged<Movie>>(`/api/descobrir?${params}`).catch(() => null)
          const ids = new Set(movies.map((m) => m.id))
          movies = [...movies, ...(more?.results ?? []).filter((m) => !ids.has(m.id))]
        }
      }
      const picked = shuffle(movies).slice(0, size)
      if (picked.length < 3) {
        setError(
          source === 'lista'
            ? 'A lista de vocês tem poucos filmes. Salvem pelo menos 3 (no coração) ou escolham outra fonte.'
            : 'Não achamos filmes suficientes com esses filtros. Tentem outra fonte ou desliguem “Só nos nossos streamings”.',
        )
        setPhase('setup')
        return
      }
      setDeck(picked)
      setVotes([{}, {}])
      setPos(0)
      setSaved(false)
      recorded.current = false
      setPhase('p1')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao montar as cartas')
      setPhase('setup')
    }
  }

  function vote(v: Vote) {
    const movie = deck[pos]
    if (!movie) return
    setVotes((prev) => {
      const next: [Votes, Votes] = [{ ...prev[0] }, { ...prev[1] }]
      next[player][movie.id] = v
      return next
    })
    if (pos + 1 < deck.length) setPos(pos + 1)
    else {
      setPos(0)
      setPhase(phase === 'p1' ? 'handoff' : 'result')
    }
  }

  function undo() {
    if (pos === 0) return
    const prevMovie = deck[pos - 1]
    setVotes((prev) => {
      const next: [Votes, Votes] = [{ ...prev[0] }, { ...prev[1] }]
      delete next[player][prevMovie.id]
      return next
    })
    setPos(pos - 1)
  }

  // Atalhos de teclado: ← passo, → quero, ↑ super.
  useEffect(() => {
    if (phase !== 'p1' && phase !== 'p2') return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowLeft') vote('no')
      else if (e.key === 'ArrowRight') vote('yes')
      else if (e.key === 'ArrowUp') {
        e.preventDefault()
        vote('super')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /* --------------------------------- Setup --------------------------------- */
  if (phase === 'setup' || phase === 'loading') {
    return (
      <div ref={area} className="mx-auto max-w-3xl scroll-mt-20 space-y-6">
        <div className="glass rounded-3xl p-5 sm:p-6">
          <h2 className="font-display text-2xl">Quem vai jogar?</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <NameInput label="Vota primeiro" tone="a" value={names.a} onChange={(a) => update({ a })} />
            <NameInput label="Vota depois" tone="b" value={names.b} onChange={(b) => update({ b })} />
          </div>
        </div>

        <div className="glass rounded-3xl p-5 sm:p-6">
          <h2 className="font-display text-2xl">De onde vêm as cartas?</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {DECK_SOURCES.map((s) => {
              const disabled = s.id === 'lista' && myList.length < 3
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setSource(s.id)}
                  className={cn(
                    'flex flex-col items-start rounded-2xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-40',
                    source === s.id ? 'border-rose-brand bg-rose-brand/15' : 'border-white/10 bg-white/[0.04] hover:border-white/25',
                  )}
                >
                  <span className="text-2xl" aria-hidden="true">
                    {s.emoji}
                  </span>
                  <span className="mt-2 text-sm font-semibold">{s.label}</span>
                  <span className="text-xs text-subtle">{s.id === 'lista' ? `${myList.length} filmes salvos` : s.hint}</span>
                </button>
              )
            })}
          </div>
          {source === 'clima' && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {MOODS.map((m) => (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => setMoodSlug(m.slug)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs transition',
                    moodSlug === m.slug ? 'border-rose-brand bg-rose-brand/20 text-ink' : 'border-white/10 text-muted hover:text-ink',
                  )}
                >
                  {m.emoji} {m.title}
                </button>
              ))}
            </div>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-subtle">Cartas por pessoa:</span>
            {SIZES.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setSize(n)}
                className={cn('h-8 w-10 rounded-full text-sm transition', size === n ? 'bg-rose-brand text-white' : 'bg-white/5 text-muted hover:text-ink')}
              >
                {n}
              </button>
            ))}
          </div>
          <PrefToggles className="mt-5" />
        </div>

        {error && <ErrorBox message={error} />}

        <div className="flex flex-col items-center gap-3 text-center">
          <button type="button" onClick={start} disabled={phase === 'loading'} className={buttonClasses('love', 'lg')}>
            {phase === 'loading' ? 'Embaralhando…' : 'Começar'} <ArrowRight className="h-5 w-5" />
          </button>
          <p className="max-w-md text-xs text-subtle">
            Cada um vota sozinho, sem espiar. Arrastem o card (ou usem os botões / setas do teclado):
            direita = quero, esquerda = passo, pra cima = super quero.
          </p>
        </div>
      </div>
    )
  }

  /* -------------------------------- Troca -------------------------------- */
  if (phase === 'handoff') {
    return (
      <div ref={area} className="relative mx-auto flex max-w-lg scroll-mt-20 flex-col items-center overflow-hidden rounded-[2rem] border border-side-b/30 bg-gradient-to-b from-side-b/15 to-transparent px-6 py-14 text-center">
        <FloatingHearts />
        <Smartphone className="relative h-14 w-14 animate-heartbeat text-side-b" />
        <h2 className="relative mt-5 font-display text-3xl sm:text-4xl">
          Agora é a vez de <span className="italic text-side-b">{names.b}</span>!
        </h2>
        <p className="relative mt-3 text-muted">
          {names.a}, passa o celular 📱 — e nada de espiar as respostas de {names.b}.
        </p>
        <button type="button" onClick={() => setPhase('p2')} className={buttonClasses('love', 'lg', 'relative mt-8')}>
          Sou {names.b}, bora! <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    )
  }

  /* -------------------------------- Votação -------------------------------- */
  if (phase === 'p1' || phase === 'p2') {
    const movie = deck[pos]
    const next = deck[pos + 1]
    return (
      <div ref={area} className="mx-auto max-w-md scroll-mt-20">
        <div className="mb-4 flex items-center justify-between">
          <p className={cn('text-sm font-semibold', player === 0 ? 'text-side-a' : 'text-side-b')}>Vez de {playerName}</p>
          <p className="text-sm tabular-nums text-subtle">
            {pos + 1} / {deck.length}
          </p>
        </div>
        <div className="mb-5 h-1 overflow-hidden rounded-full bg-white/10">
          <div
            className={cn('h-full rounded-full transition-all', player === 0 ? 'bg-side-a' : 'bg-side-b')}
            style={{ width: `${(pos / deck.length) * 100}%` }}
          />
        </div>
        <div className="relative">
          {next && (
            <div className="pointer-events-none absolute inset-0 mx-auto w-full max-w-sm scale-[0.94] overflow-hidden rounded-[2rem] opacity-50 blur-[1px]" aria-hidden="true">
              <Poster title={next.title} year={next.year} path={next.posterPath} size="w500" showTitle={false} />
            </div>
          )}
          {movie && <SwipeCard key={`${phase}-${movie.id}`} movie={movie} onVote={vote} />}
        </div>
        <div className="mt-6 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={undo}
            disabled={pos === 0}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/5 text-subtle transition hover:text-ink disabled:opacity-30"
            aria-label="Desfazer"
            title="Desfazer"
          >
            <Undo2 className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => vote('no')}
            className="grid h-16 w-16 place-items-center rounded-full border-2 border-rose-brand/60 bg-rose-brand/10 text-rose-brand transition hover:scale-110"
            aria-label="Passo"
          >
            <X className="h-8 w-8" />
          </button>
          <button
            type="button"
            onClick={() => vote('super')}
            className="grid h-13 w-13 place-items-center rounded-full border-2 border-gold/60 bg-gold/10 text-gold transition hover:scale-110"
            aria-label="Super quero"
          >
            <Star className="h-6 w-6 fill-gold" />
          </button>
          <button
            type="button"
            onClick={() => vote('yes')}
            className="grid h-16 w-16 place-items-center rounded-full border-2 border-mint/60 bg-mint/10 text-mint transition hover:scale-110"
            aria-label="Quero"
          >
            <Heart className="h-8 w-8 fill-mint" />
          </button>
          <Link
            href={movie ? `/filme/${movie.id}` : '#'}
            target="_blank"
            className="grid h-11 w-11 place-items-center rounded-full bg-white/5 text-subtle transition hover:text-ink"
            aria-label="Ver detalhes em outra aba"
            title="Detalhes (abre em outra aba)"
          >
            <Info className="h-5 w-5" />
          </Link>
        </div>
      </div>
    )
  }

  /* ------------------------------- Resultado ------------------------------- */
  const [va, vb] = votes
  const matches = deck
    .filter((m) => voteScore(va[m.id]) > 0 && voteScore(vb[m.id]) > 0)
    .sort((x, y) => voteScore(va[y.id]) + voteScore(vb[y.id]) - (voteScore(va[x.id]) + voteScore(vb[x.id])) || y.rating - x.rating)
  const favorite = (v: Votes) =>
    deck.find((m) => v[m.id] === 'super') ?? deck.find((m) => v[m.id] === 'yes') ?? null
  const favA = favorite(va)
  const favB = favorite(vb)
  const canCross = favA && favB && favA.id !== favB.id
  const onlyA = deck.filter((m) => voteScore(va[m.id]) > 0 && !voteScore(vb[m.id]))
  const onlyB = deck.filter((m) => voteScore(vb[m.id]) > 0 && !voteScore(va[m.id]))
  const top = matches[0]

  return (
    <div ref={area} className="scroll-mt-20 space-y-10">
      {top ? (
        <section className="relative overflow-hidden rounded-[2rem] border border-rose-brand/30 bg-gradient-to-br from-rose-brand/20 via-wine-800/60 to-side-b/15 p-6 sm:p-8">
          <FloatingHearts />
          <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:items-center">
            <div className="w-40 shrink-0 animate-pop-in overflow-hidden rounded-2xl shadow-2xl ring-2 ring-gold sm:w-48">
              <div className="aspect-[2/3]">
                <Poster title={top.title} year={top.year} path={top.posterPath} size="w342" />
              </div>
            </div>
            <div className="text-center sm:text-left">
              <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold">É match! 💞</p>
              <h2 className="mt-2 font-display text-4xl leading-tight sm:text-5xl">{top.title}</h2>
              <p className="mt-2 text-muted">
                {names.a} e {names.b} curtiram{' '}
                {matches.length === 1 ? 'este filme' : `${matches.length} filmes em comum — este é o favorito`}.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
                <Link href={`/filme/${top.id}`} className={buttonClasses('love', 'md')}>
                  Ver onde assistir <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  disabled={saved}
                  onClick={() => {
                    couple.addMany(WISHLIST_ID, matches, ['a', 'b'])
                    setSaved(true)
                  }}
                  className={buttonClasses('glass', 'md')}
                >
                  <Heart className="h-4 w-4" /> {saved ? 'Salvos na lista!' : 'Salvar matches na lista'}
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <EmptyState emoji="🙈" title="Nenhum match desta vez…">
          Os opostos se atraem! Que tal cruzar o filme favorito de cada um e achar um meio-termo?
        </EmptyState>
      )}

      <div className="flex flex-wrap justify-center gap-3">
        {canCross && (
          <Link href={`/cruzar?a=${favA.id}&b=${favB.id}`} className={buttonClasses(top ? 'outline' : 'love', 'md')}>
            <HeartHandshake className="h-4 w-4" /> Cruzar o favorito de cada um ({favA.title} + {favB.title})
          </Link>
        )}
        <button type="button" onClick={() => setPhase('setup')} className={buttonClasses('ghost', 'md')}>
          <RotateCcw className="h-4 w-4" /> Jogar de novo
        </button>
      </div>
      <p className="flex items-center justify-center gap-2 text-center text-xs text-subtle">
        <Brain className="h-4 w-4 text-lilac" /> Os votos de {names.a} e {names.b} ensinaram o algoritmo de vocês.{' '}
        <Link href="/para-voces" className="text-rose-soft underline-offset-2 hover:underline">
          Ver recomendações
        </Link>
      </p>

      {matches.length > 1 && (
        <section>
          <h3 className="mb-4 font-display text-2xl">Todos os matches</h3>
          <MovieGrid>
            {matches.map((m) => (
              <MovieCard
                key={m.id}
                movie={m}
                badge={
                  voteScore(va[m.id]) + voteScore(vb[m.id]) >= 3 ? (
                    <span className="absolute bottom-2 right-2 rounded-full bg-gold px-2 py-1 text-[11px] font-bold text-wine-950">⭐ super</span>
                  ) : null
                }
              />
            ))}
          </MovieGrid>
        </section>
      )}

      {(onlyA.length > 0 || onlyB.length > 0) && (
        <section className="grid gap-6 md:grid-cols-2">
          <AlmostList title={`Só ${names.a} curtiu`} tone="a" movies={onlyA} />
          <AlmostList title={`Só ${names.b} curtiu`} tone="b" movies={onlyB} />
        </section>
      )}
    </div>
  )
}

function NameInput({ label, tone, value, onChange }: { label: string; tone: 'a' | 'b'; value: string; onChange: (v: string) => void }) {
  // Guarda o texto enquanto digita e só salva ao sair do campo (a sala sincronizada recebe uma mudança só).
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <label className="block">
      <span className={cn('text-xs font-semibold uppercase tracking-wider', tone === 'a' ? 'text-side-a' : 'text-side-b')}>{label}</span>
      <input
        value={draft ?? value}
        maxLength={20}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== null && draft.trim()) onChange(draft.trim())
          setDraft(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        className={cn(
          'mt-1.5 h-11 w-full rounded-full border bg-white/[0.06] px-4 text-sm outline-none',
          tone === 'a' ? 'border-side-a/40 focus:border-side-a' : 'border-side-b/40 focus:border-side-b',
        )}
      />
    </label>
  )
}

function AlmostList({ title, tone, movies }: { title: string; tone: 'a' | 'b'; movies: CardMovie[] }) {
  if (!movies.length) return <div />
  return (
    <div className={cn('glass rounded-3xl p-4', tone === 'a' ? 'border-side-a/25' : 'border-side-b/25')}>
      <h3 className={cn('mb-3 text-sm font-semibold', tone === 'a' ? 'text-side-a' : 'text-side-b')}>{title}</h3>
      <ul className="space-y-2">
        {movies.map((m) => (
          <li key={m.id}>
            <Link href={`/filme/${m.id}`} className="flex items-center gap-3 rounded-xl p-1.5 transition hover:bg-white/5">
              <span className="h-12 w-8 shrink-0 overflow-hidden rounded-md">
                <Poster title={m.title} path={m.posterPath} size="w92" showTitle={false} />
              </span>
              <span className="min-w-0 truncate text-sm">{m.title}</span>
              <span className="ml-auto text-xs text-subtle">{m.year}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
