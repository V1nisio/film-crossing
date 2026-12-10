'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Check, Heart, HeartHandshake, Inbox, Share2, Trash2, X } from 'lucide-react'
import { useApp } from '@/components/AppProvider'
import { MovieCard, MovieGrid } from '@/components/movie/MovieCard'
import { Roulette } from '@/components/Roulette'
import { buttonClasses, ButtonLink, EmptyState } from '@/components/ui'
import { decodeList, encodeList, useLists, type SavedMovie } from '@/lib/client/stores'
import type { CardMovie } from '@/lib/types'
import { cn } from '@/lib/utils'

type Tab = 'want' | 'seen'
type Sort = 'recentes' | 'nota' | 'titulo' | 'ano'

const SORTS: { id: Sort; label: string }[] = [
  { id: 'recentes', label: 'Adicionados por último' },
  { id: 'nota', label: 'Maior nota' },
  { id: 'titulo', label: 'Título (A–Z)' },
  { id: 'ano', label: 'Mais novos' },
]

function toCard(m: SavedMovie): CardMovie {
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

function sortList(list: SavedMovie[], sort: Sort, tab: Tab): SavedMovie[] {
  const out = list.slice()
  if (sort === 'nota') out.sort((a, b) => (tab === 'seen' ? (b.hearts ?? 0) - (a.hearts ?? 0) : 0) || b.rating - a.rating)
  else if (sort === 'titulo') out.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  else if (sort === 'ano') out.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
  else out.sort((a, b) => b.addedAt - a.addedAt)
  return out
}

export function ListaClient() {
  const { mode } = useApp()
  const router = useRouter()
  const sp = useSearchParams()
  const { want, seen, toggleSeen, remove, rate, merge, clear } = useLists()
  const [tab, setTab] = useState<Tab>('want')
  const [sort, setSort] = useState<Sort>('recentes')
  const [picking, setPicking] = useState<number[] | null>(null)
  const [shareMsg, setShareMsg] = useState<string | null>(null)

  const myWant = want.filter((m) => m.source === mode)
  const mySeen = seen.filter((m) => m.source === mode)
  const hiddenCount = want.length + seen.length - myWant.length - mySeen.length
  const list = sortList(tab === 'want' ? myWant : mySeen, sort, tab)

  const incomingCode = sp.get('importar')
  const incoming = incomingCode ? decodeList(incomingCode) : null

  function closeImport() {
    router.replace('/lista', { scroll: false })
  }

  async function share() {
    const code = encodeList(myWant, mySeen, mode)
    const url = `${window.location.origin}/lista?importar=${code}`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Nossa lista de filmes 💕', text: 'Junta essa lista com a sua no Pipoca a Dois:', url })
        return
      }
      await navigator.clipboard.writeText(url)
      setShareMsg('Link copiado! Mandem pelo WhatsApp e abram no outro celular. 💌')
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setShareMsg(`Copie este link: ${url}`)
    }
  }

  function togglePick(id: number) {
    setPicking((p) => {
      if (!p) return p
      if (p.includes(id)) return p.filter((x) => x !== id)
      return p.length >= 2 ? [p[1], id] : [...p, id]
    })
  }

  return (
    <div className="space-y-6">
      {incoming && (
        <div className="glass-strong flex flex-col gap-3 rounded-3xl border-gold/40 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Inbox className="mt-0.5 h-6 w-6 shrink-0 text-gold" />
            <div>
              <p className="font-semibold">Chegou uma lista compartilhada 💌</p>
              <p className="text-sm text-muted">
                {incoming.want.length} pra ver e {incoming.seen.length} já vistos.{' '}
                {incoming.source !== mode && 'Atenção: ela foi feita em outro modo de dados (demo/TMDB).'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                merge(incoming)
                closeImport()
              }}
              className={buttonClasses('gold', 'sm')}
            >
              Juntar com a nossa
            </button>
            <button type="button" onClick={closeImport} className={buttonClasses('ghost', 'sm')}>
              Ignorar
            </button>
          </div>
        </div>
      )}
      {incomingCode && !incoming && (
        <p className="rounded-2xl bg-rose-brand/10 px-4 py-3 text-sm text-rose-soft">Esse link de lista está quebrado ou incompleto. 😕</p>
      )}

      {/* Abas + ações */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex self-start rounded-full bg-white/5 p-1">
          {(
            [
              ['want', `Queremos ver (${myWant.length})`],
              ['seen', `Já vimos (${mySeen.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id)
                setPicking(null)
              }}
              className={cn(
                'rounded-full px-4 py-2 text-sm font-semibold transition',
                tab === id ? 'bg-rose-brand text-white shadow-lg shadow-rose-brand/30' : 'text-muted hover:text-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="h-9 rounded-full border border-white/12 bg-wine-800 px-3 text-sm outline-none"
            aria-label="Ordenar"
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          {tab === 'want' && myWant.length >= 2 && (
            <button
              type="button"
              onClick={() => setPicking((p) => (p ? null : []))}
              className={buttonClasses(picking ? 'love' : 'glass', 'sm')}
            >
              <HeartHandshake className="h-4 w-4" /> {picking ? 'Cancelar' : 'Cruzar 2 da lista'}
            </button>
          )}
          {myWant.length + mySeen.length > 0 && (
            <button type="button" onClick={share} className={buttonClasses('glass', 'sm')}>
              <Share2 className="h-4 w-4" /> Enviar lista pro amor
            </button>
          )}
        </div>
      </div>

      {shareMsg && (
        <p className="break-all rounded-2xl bg-mint/10 px-4 py-3 text-sm text-mint" role="status">
          {shareMsg}
        </p>
      )}

      {picking && (
        <div className="sticky top-20 z-30 flex flex-col gap-3 rounded-2xl border border-rose-brand/40 bg-wine-900/90 p-4 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            Escolham <strong>2 filmes</strong> pra cruzar ({picking.length}/2):{' '}
            <span className="text-muted">{picking.map((id) => myWant.find((m) => m.id === id)?.title).join(' + ')}</span>
          </p>
          <ButtonLink
            href={picking.length === 2 ? `/cruzar?a=${picking[0]}&b=${picking[1]}` : '#'}
            aria-disabled={picking.length !== 2}
            className={cn(picking.length !== 2 && 'pointer-events-none opacity-40')}
            size="sm"
          >
            Cruzar esses dois 💞
          </ButtonLink>
        </div>
      )}

      {tab === 'want' && myWant.length >= 2 && !picking && (
        <Roulette movies={myWant.map(toCard)} title="Sortear da nossa lista" />
      )}

      {list.length ? (
        <MovieGrid>
          {list.map((m) => {
            const card = toCard(m)
            const picked = picking?.includes(m.id)
            return (
              <div key={`${m.source}-${m.id}`} className="relative">
                <MovieCard
                  movie={card}
                  footer={
                    tab === 'want' ? (
                      <div className="mt-2 flex gap-1.5 px-0.5">
                        <button
                          type="button"
                          onClick={() => toggleSeen(m)}
                          className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-xs text-muted transition hover:bg-mint/15 hover:text-mint"
                        >
                          <Check className="h-3 w-3" /> Vimos
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(m)}
                          className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-xs text-subtle transition hover:bg-rose-brand/15 hover:text-rose-soft"
                          aria-label={`Remover ${m.title}`}
                        >
                          <X className="h-3 w-3" /> Tirar
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center justify-between px-0.5">
                        <div className="flex" aria-label="Nota do casal">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => rate(m, n === m.hearts ? 0 : n)}
                              className="p-0.5 transition-transform hover:scale-125"
                              aria-label={`${n} ${n === 1 ? 'coração' : 'corações'}`}
                            >
                              <Heart className={cn('h-4 w-4', n <= (m.hearts ?? 0) ? 'fill-rose-brand text-rose-brand' : 'text-subtle')} />
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(m)}
                          className="rounded-full p-1 text-subtle hover:text-rose-soft"
                          aria-label={`Remover ${m.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )
                  }
                />
                {picking && (
                  <button
                    type="button"
                    onClick={() => togglePick(m.id)}
                    aria-pressed={picked}
                    aria-label={`Escolher ${m.title}`}
                    className={cn(
                      'absolute inset-0 z-10 rounded-2xl transition',
                      picked ? 'bg-rose-brand/25 ring-4 ring-rose-brand' : 'bg-black/30 hover:bg-black/10',
                    )}
                  >
                    {picked && (
                      <span className="absolute left-1/2 top-1/3 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full bg-rose-brand text-xl font-bold text-white shadow-xl">
                        {picking.indexOf(m.id) + 1}
                      </span>
                    )}
                  </button>
                )}
              </div>
            )
          })}
        </MovieGrid>
      ) : tab === 'want' ? (
        <EmptyState
          emoji="💌"
          title="A lista de vocês está vazia"
          action={
            <>
              <ButtonLink href="/explorar">Explorar filmes</ButtonLink>
              <ButtonLink href="/match" variant="glass">
                Jogar o Match
              </ButtonLink>
            </>
          }
        >
          Toquem no coração ♥ de qualquer filme para guardar aqui.
        </EmptyState>
      ) : (
        <EmptyState emoji="🎬" title="Nenhum filme marcado como visto">
          Na página de um filme, toquem em “Marcar como visto” e deem uma nota em corações. Os favoritos (4–5 ♥) viram
          base para as recomendações da página inicial.
        </EmptyState>
      )}

      {hiddenCount > 0 && (
        <p className="text-center text-xs text-subtle">
          {hiddenCount} {hiddenCount === 1 ? 'filme salvo' : 'filmes salvos'} em outro modo de dados (demo/TMDB) não{' '}
          {hiddenCount === 1 ? 'aparece' : 'aparecem'} aqui.
        </p>
      )}

      {myWant.length + mySeen.length > 0 && (
        <div className="pt-6 text-center">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Apagar toda a lista deste aparelho? Não dá pra desfazer.')) clear()
            }}
            className="text-xs text-subtle underline-offset-2 hover:text-rose-soft hover:underline"
          >
            Apagar a lista inteira
          </button>
        </div>
      )}
    </div>
  )
}
