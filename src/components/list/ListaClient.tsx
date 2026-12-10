'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { Check, HeartHandshake, History, Inbox, Pencil, Plus, Share2, Trash2, X } from 'lucide-react'
import { useApp } from '@/components/AppProvider'
import { MovieCard, MovieGrid } from '@/components/movie/MovieCard'
import { Roulette } from '@/components/Roulette'
import { MovieSearch } from '@/components/search/MovieSearch'
import { PersonAvatar } from '@/components/sync/People'
import { SyncCard } from '@/components/sync/SyncCard'
import { buttonClasses, ButtonLink, EmptyState, GridSkeleton } from '@/components/ui'
import { couple, decodeShare, encodeShare, useCoupleState } from '@/lib/client/couple'
import { keyOf } from '@/lib/sync/ops'
import { WISHLIST_ID, type ListItem, type MovieSnap, type SeenItem } from '@/lib/sync/types'
import type { CardMovie } from '@/lib/types'
import { cn, timeAgo } from '@/lib/utils'
import { NewListForm, RatingRows, WantToggles } from './ListBits'

const SEEN_TAB = 'vistos'
type Filter = 'todos' | 'dois' | 'a' | 'b'
type Sort = 'recentes' | 'dois' | 'nota' | 'titulo' | 'ano'

const SORTS: { id: Sort; label: string; seen?: boolean; list?: boolean }[] = [
  { id: 'recentes', label: 'Mais recentes' },
  { id: 'dois', label: 'Os dois querem primeiro', list: true },
  { id: 'nota', label: 'Maior nota' },
  { id: 'titulo', label: 'Título (A–Z)' },
  { id: 'ano', label: 'Mais novos' },
]

function toCard(m: MovieSnap): CardMovie {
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

const coupleScore = (s: SeenItem) => {
  const r = [s.ratings.a, s.ratings.b].filter((x): x is number => Boolean(x))
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0
}

function sortItems(list: ListItem[], sort: Sort): ListItem[] {
  const out = list.slice()
  if (sort === 'dois') out.sort((a, b) => b.wants.length - a.wants.length || b.addedAt - a.addedAt)
  else if (sort === 'nota') out.sort((a, b) => b.rating - a.rating)
  else if (sort === 'titulo') out.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  else if (sort === 'ano') out.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
  else out.sort((a, b) => b.addedAt - a.addedAt)
  return out
}

function sortSeen(list: SeenItem[], sort: Sort): SeenItem[] {
  const out = list.slice()
  if (sort === 'nota') out.sort((a, b) => coupleScore(b) - coupleScore(a) || b.rating - a.rating)
  else if (sort === 'titulo') out.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  else if (sort === 'ano') out.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
  else out.sort((a, b) => b.seenAt - a.seenAt)
  return out
}

function Pill({ active, onClick, children, className }: { active: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition',
        active ? 'border-rose-brand bg-rose-brand/20 text-ink' : 'border-white/10 bg-white/[0.04] text-muted hover:border-white/25 hover:text-ink',
        className,
      )}
    >
      {children}
    </button>
  )
}

function SmallButton({ label, onClick, tone = 'default', children }: { label: string; onClick: () => void; tone?: 'default' | 'mint' | 'rose'; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'grid h-7 w-7 place-items-center rounded-full bg-white/5 text-subtle transition',
        tone === 'mint' && 'hover:bg-mint/15 hover:text-mint',
        tone === 'rose' && 'hover:bg-rose-brand/15 hover:text-rose-soft',
        tone === 'default' && 'hover:bg-white/10 hover:text-ink',
      )}
    >
      {children}
    </button>
  )
}

export function ListaClient() {
  const { mode, sync } = useApp()
  const router = useRouter()
  const sp = useSearchParams()
  const state = useCoupleState()
  const { doc, me, room, ready } = state
  const names = doc.names

  const [tab, setTab] = useState<string>(WISHLIST_ID)
  const [filter, setFilter] = useState<Filter>('todos')
  const [sort, setSort] = useState<Sort>('recentes')
  const [picking, setPicking] = useState<number[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState(false)
  const [shareMsg, setShareMsg] = useState<string | null>(null)
  const [showActivity, setShowActivity] = useState(false)

  const incomingCode = sp.get('importar')
  const incoming = incomingCode ? decodeShare(incomingCode) : null

  if (!ready) return <GridSkeleton />

  const lists = doc.lists
  const current = tab === SEEN_TAB ? null : (lists.find((l) => l.id === tab) ?? lists[0])
  const seenKeys = new Set(doc.seen.map(keyOf))
  const items = current ? current.items.filter((i) => i.source === mode) : []
  const seen = doc.seen.filter((s) => s.source === mode)
  const hiddenCount =
    doc.lists.reduce((n, l) => n + l.items.filter((i) => i.source !== mode).length, 0) + doc.seen.filter((s) => s.source !== mode).length

  const counts = {
    todos: items.length,
    dois: items.filter((i) => i.wants.length === 2).length,
    a: items.filter((i) => i.wants.includes('a')).length,
    b: items.filter((i) => i.wants.includes('b')).length,
  }
  const activeFilter = current && counts[filter] === 0 && filter !== 'todos' ? 'todos' : filter
  const filtered = items.filter((i) => (activeFilter === 'todos' ? true : activeFilter === 'dois' ? i.wants.length === 2 : i.wants.includes(activeFilter)))
  const shownItems = sortItems(filtered, sort)
  const shownSeen = sortSeen(seen, sort)
  const both = items.filter((i) => i.wants.length === 2)
  const rouletteMovies = (both.length >= 2 && activeFilter === 'todos' ? both : filtered).map(toCard)

  function selectTab(id: string) {
    setTab(id)
    setPicking(null)
    setEditing(false)
    setFilter('todos')
  }

  function closeImport() {
    router.replace('/lista', { scroll: false })
  }

  async function share() {
    const url = `${window.location.origin}/lista?importar=${encodeShare(doc, mode)}`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Nossa lista de filmes 💕', text: 'Junta essa lista com a sua no Film Crossing:', url })
        return
      }
      await navigator.clipboard.writeText(url)
      setShareMsg('Link copiado! Mandem pelo WhatsApp e abram no outro celular. 💌')
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setShareMsg(`Copiem este link: ${url}`)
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
                {incoming.want} pra ver e {incoming.seen} já vistos.{' '}
                {incoming.source !== mode && 'Atenção: ela foi feita em outro modo de dados (demo/TMDB).'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                couple.mergeDoc(incoming.doc)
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

      <SyncCard />
      {state.error && !room && (
        <p className="flex items-center justify-between gap-3 rounded-2xl bg-gold/10 px-4 py-3 text-sm text-gold" role="status">
          {state.error}
          <button type="button" onClick={() => couple.clearError()} className="shrink-0 text-xs underline">
            ok
          </button>
        </p>
      )}

      {/* ------------------------------ Abas ------------------------------ */}
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Listas">
        {lists.map((l) => (
          <Pill key={l.id} active={current?.id === l.id} onClick={() => selectTab(l.id)}>
            <span aria-hidden="true">{l.emoji}</span> {l.name}
            <span className="text-xs text-subtle">{l.items.filter((i) => i.source === mode).length}</span>
          </Pill>
        ))}
        <Pill active={tab === SEEN_TAB} onClick={() => selectTab(SEEN_TAB)}>
          <Check className="h-4 w-4 text-mint" /> Já vimos <span className="text-xs text-subtle">{seen.length}</span>
        </Pill>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-dashed border-white/20 px-3.5 py-2 text-sm text-rose-soft transition hover:border-rose-soft/60"
        >
          <Plus className="h-4 w-4" /> Nova lista
        </button>
      </div>

      {creating && (
        <div className="glass max-w-md rounded-3xl p-4">
          <NewListForm
            onCancel={() => setCreating(false)}
            onCreate={(name, emoji) => {
              selectTab(couple.createList(name, emoji))
              setCreating(false)
            }}
          />
        </div>
      )}

      {current && current.id !== WISHLIST_ID && (
        <div className="flex flex-wrap items-center gap-2">
          {editing ? (
            <div className="glass w-full max-w-md rounded-3xl p-4">
              <NewListForm
                initialName={current.name}
                initialEmoji={current.emoji}
                submitLabel="Salvar"
                onCancel={() => setEditing(false)}
                onCreate={(name, emoji) => {
                  couple.editList(current.id, { name, emoji })
                  setEditing(false)
                }}
              />
            </div>
          ) : (
            <>
              <h2 className="mr-2 font-display text-2xl">
                {current.emoji} {current.name}
              </h2>
              <button type="button" onClick={() => setEditing(true)} className={buttonClasses('ghost', 'sm')}>
                <Pencil className="h-4 w-4" /> Renomear
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Apagar a lista “${current.name}”?${room ? ' Ela some nos dois celulares.' : ''}`)) {
                    couple.deleteList(current.id)
                    selectTab(WISHLIST_ID)
                  }
                }}
                className={buttonClasses('ghost', 'sm', 'text-rose-soft')}
              >
                <Trash2 className="h-4 w-4" /> Apagar lista
              </button>
            </>
          )}
        </div>
      )}

      {current && (
        <MovieSearch
          className="max-w-xl"
          placeholder={`Adicionar um filme em ${current.emoji} ${current.name}…`}
          onSelect={(m) => couple.addToList(current.id, m)}
        />
      )}

      {/* ---------------------------- Ferramentas ---------------------------- */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {current ? (
          <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filtrar por quem quer ver">
            <Pill active={activeFilter === 'todos'} onClick={() => setFilter('todos')} className="py-1.5 text-xs">
              Todos <span className="text-subtle">{counts.todos}</span>
            </Pill>
            <Pill active={activeFilter === 'dois'} onClick={() => setFilter('dois')} className="py-1.5 text-xs">
              💞 Os dois querem <span className="text-subtle">{counts.dois}</span>
            </Pill>
            {(['a', 'b'] as const).map((w) => (
              <Pill key={w} active={activeFilter === w} onClick={() => setFilter(w)} className="py-1.5 text-xs">
                <PersonAvatar who={w} name={names[w]} size="xs" /> {names[w]} quer <span className="text-subtle">{counts[w]}</span>
              </Pill>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Deem corações de 1 a 5 — cada um a sua nota. Isso ensina o algoritmo de vocês.</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="h-9 rounded-full border border-white/12 bg-wine-800 px-3 text-sm outline-none"
            aria-label="Ordenar"
          >
            {SORTS.filter((s) => current || !s.list).map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          {current && items.length >= 2 && (
            <button type="button" onClick={() => setPicking((p) => (p ? null : []))} className={buttonClasses(picking ? 'love' : 'glass', 'sm')}>
              <HeartHandshake className="h-4 w-4" /> {picking ? 'Cancelar' : 'Cruzar 2 da lista'}
            </button>
          )}
          {!room && items.length + seen.length > 0 && (
            <button type="button" onClick={share} className={buttonClasses('glass', 'sm')} title="Manda Queremos ver + Já vimos por link">
              <Share2 className="h-4 w-4" /> Enviar por link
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
            <span className="text-muted">{picking.map((id) => items.find((m) => m.id === id)?.title).join(' + ')}</span>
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

      {current && rouletteMovies.length >= 2 && !picking && (
        <Roulette
          movies={rouletteMovies}
          title={both.length >= 2 && activeFilter === 'todos' ? 'Sortear entre os que os dois querem 💞' : `Sortear de ${current.name}`}
        />
      )}

      {/* ------------------------------ Filmes ------------------------------ */}
      {current ? (
        shownItems.length ? (
          <MovieGrid>
            {shownItems.map((m) => {
              const picked = picking?.includes(m.id)
              const isBoth = m.wants.length === 2
              return (
                <div key={keyOf(m)} className="relative">
                  <MovieCard
                    movie={toCard(m)}
                    badge={
                      isBoth ? (
                        <span className="absolute bottom-2 right-2 rounded-full bg-gold/95 px-2 py-1 text-[11px] font-bold text-wine-950">💞 os dois</span>
                      ) : null
                    }
                    footer={
                      <div className="mt-2 space-y-1 px-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <WantToggles wants={m.wants} names={names} me={me} size="xs" onToggle={(w, on) => couple.setWant(current.id, m, w, on)} />
                          <div className="flex gap-1">
                            {!seenKeys.has(keyOf(m)) && (
                              <SmallButton label={`Marcar ${m.title} como visto`} tone="mint" onClick={() => couple.setSeen(m, true)}>
                                <Check className="h-3.5 w-3.5" />
                              </SmallButton>
                            )}
                            <SmallButton label={`Tirar ${m.title} desta lista`} tone="rose" onClick={() => couple.removeFromList(current.id, m)}>
                              <X className="h-3.5 w-3.5" />
                            </SmallButton>
                          </div>
                        </div>
                        {(room || m.addedBy) && (
                          <p className="truncate text-[11px] text-subtle">
                            {m.addedBy ? `por ${names[m.addedBy]} · ` : ''}
                            {timeAgo(m.addedAt)}
                          </p>
                        )}
                      </div>
                    }
                  />
                  {picking && (
                    <button
                      type="button"
                      onClick={() => togglePick(m.id)}
                      aria-pressed={picked}
                      aria-label={`Escolher ${m.title}`}
                      className={cn('absolute inset-0 z-10 rounded-2xl transition', picked ? 'bg-rose-brand/25 ring-4 ring-rose-brand' : 'bg-black/30 hover:bg-black/10')}
                    >
                      {picked && (
                        <span className="absolute left-1/2 top-1/3 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full bg-rose-deep text-xl font-bold text-white shadow-xl">
                          {picking.indexOf(m.id) + 1}
                        </span>
                      )}
                    </button>
                  )}
                </div>
              )
            })}
          </MovieGrid>
        ) : items.length ? (
          <EmptyState emoji="🔎" title="Nenhum filme com esse filtro">
            Troquem o filtro acima para ver os outros.
          </EmptyState>
        ) : current.id === WISHLIST_ID ? (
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
            Toquem no coração ♥ de qualquer filme (ou busquem acima) para guardar aqui. Cada um marca o seu — quando os dois
            querem, aparece 💞.
          </EmptyState>
        ) : (
          <EmptyState emoji={current.emoji} title="Lista vazia por enquanto">
            Busquem um filme aqui em cima, ou usem o botão <strong>Listas</strong> na página de qualquer filme.
          </EmptyState>
        )
      ) : shownSeen.length ? (
        <MovieGrid>
          {shownSeen.map((m) => (
            <MovieCard
              key={keyOf(m)}
              movie={toCard(m)}
              footer={
                <div className="mt-2 flex items-end justify-between gap-1 px-0.5">
                  <RatingRows item={m} names={names} compact />
                  <SmallButton label={`Tirar ${m.title} de Já vimos`} tone="rose" onClick={() => couple.setSeen(m, false)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </SmallButton>
                </div>
              }
            />
          ))}
        </MovieGrid>
      ) : (
        <EmptyState emoji="🎬" title="Nenhum filme marcado como visto">
          Na página de um filme (ou no ✓ dos cards), marquem como visto e cada um dá sua nota em corações. As notas viram
          base para o algoritmo de vocês.
        </EmptyState>
      )}

      {/* ---------------------------- Histórico ---------------------------- */}
      {doc.activity.length > 0 && (
        <section className="glass rounded-3xl p-4">
          <button type="button" onClick={() => setShowActivity((v) => !v)} aria-expanded={showActivity} className="flex w-full items-center gap-2 text-left text-sm font-semibold">
            <History className="h-4 w-4 text-rose-soft" /> O que rolou nas listas
            <span className="ml-auto text-xs font-normal text-subtle">{showActivity ? 'esconder' : `${Math.min(doc.activity.length, 15)} recentes`}</span>
          </button>
          {showActivity && (
            <ul className="mt-3 space-y-2">
              {doc.activity.slice(0, 15).map((a) => (
                <li key={a.id} className="flex items-start gap-2.5 text-sm">
                  {a.who ? <PersonAvatar who={a.who} name={names[a.who]} size="xs" className="mt-0.5" /> : <span className="w-5 text-center">·</span>}
                  <span className="min-w-0 flex-1 text-muted">{a.text}</span>
                  <span className="shrink-0 text-xs text-subtle">{timeAgo(a.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {hiddenCount > 0 && (
        <p className="text-center text-xs text-subtle">
          {hiddenCount} {hiddenCount === 1 ? 'filme salvo' : 'filmes salvos'} em outro modo de dados (demo/TMDB) não{' '}
          {hiddenCount === 1 ? 'aparece' : 'aparecem'} aqui.
        </p>
      )}

      {(items.length > 0 || seen.length > 0 || lists.length > 1) && (
        <div className="pt-4 text-center">
          <button
            type="button"
            onClick={() => {
              const msg = room
                ? 'Apagar TODAS as listas, notas e votos? Vocês estão conectados, então apaga nos dois celulares.'
                : 'Apagar todas as listas, notas e votos deste aparelho? Não dá pra desfazer.'
              if (window.confirm(msg)) couple.clear()
            }}
            className="text-xs text-subtle underline-offset-2 hover:text-rose-soft hover:underline"
          >
            Apagar todas as listas
          </button>
        </div>
      )}
      {!sync && !room && (
        <p className="text-center text-xs text-subtle">Quer as listas iguais nos dois celulares, ao vivo? Vejam Ajustes → Sala do casal.</p>
      )}
    </div>
  )
}
