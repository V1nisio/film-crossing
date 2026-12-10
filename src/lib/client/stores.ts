'use client'

import { useCallback, useSyncExternalStore } from 'react'
import type { CardMovie, SourceId } from '@/lib/types'

/**
 * Dados do casal guardados NO NAVEGADOR (localStorage): lista, streamings,
 * nomes e preferências. Não há login nem servidor — cada aparelho tem a sua
 * cópia (veja "Limitações" no README e como sincronizar no futuro).
 */

type Listener = () => void

function createStore<T>(key: string, initial: T) {
  const listeners = new Set<Listener>()
  let cachedRaw: string | null | undefined
  let cachedValue: T = initial

  function read(): T {
    if (typeof window === 'undefined') return initial
    let raw: string | null = null
    try {
      raw = window.localStorage.getItem(key)
    } catch {
      return cachedValue
    }
    if (raw !== cachedRaw) {
      cachedRaw = raw
      try {
        cachedValue = raw ? ({ ...initialObject(initial), ...JSON.parse(raw) } as T) : initial
      } catch {
        cachedValue = initial
      }
    }
    return cachedValue
  }

  function write(next: T | ((prev: T) => T)) {
    const value = typeof next === 'function' ? (next as (prev: T) => T)(read()) : next
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* armazenamento cheio ou bloqueado: ignora */
    }
    listeners.forEach((l) => l())
  }

  function subscribe(listener: Listener) {
    listeners.add(listener)
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) listener()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', onStorage)
    }
  }

  function useValue(): T {
    return useSyncExternalStore(subscribe, read, () => initial)
  }

  return { read, write, useValue }
}

/** Para objetos, mescla com o valor inicial (novos campos ganham o padrão). */
function initialObject<T>(initial: T): object {
  return initial && typeof initial === 'object' && !Array.isArray(initial) ? initial : {}
}

/* ------------------------------ Nossos streamings ------------------------------ */

const streamingsStore = createStore<{ ids: number[] }>('pad:streamings', { ids: [] })

export function useStreamings() {
  const { ids } = streamingsStore.useValue()
  const toggle = useCallback((id: number) => {
    streamingsStore.write((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [...s.ids, id] }))
  }, [])
  const set = useCallback((next: number[]) => streamingsStore.write({ ids: next }), [])
  return { ids, toggle, set }
}

/* -------------------------------- Preferências -------------------------------- */

export interface Prefs {
  /** Filtrar pelos nossos streamings por padrão. */
  onlyMine: boolean
  /** Esconder filmes marcados como "já vimos" nas recomendações. */
  hideSeen: boolean
}

const prefsStore = createStore<Prefs>('pad:prefs', { onlyMine: true, hideSeen: true })

export function usePrefs() {
  const prefs = prefsStore.useValue()
  const update = useCallback((patch: Partial<Prefs>) => prefsStore.write((p) => ({ ...p, ...patch })), [])
  return { prefs, update }
}

/* ----------------------------------- Casal ----------------------------------- */

const coupleStore = createStore<{ a: string; b: string }>('pad:casal', { a: 'Mozão', b: 'Benzinho' })

export function useCouple() {
  const names = coupleStore.useValue()
  const update = useCallback(
    (patch: Partial<{ a: string; b: string }>) => coupleStore.write((n) => ({ ...n, ...patch })),
    [],
  )
  return { names, update }
}

/* -------------------------------- Nossa lista -------------------------------- */

export interface SavedMovie {
  id: number
  source: SourceId
  title: string
  year: number | null
  posterPath: string | null
  genreIds: number[]
  rating: number
  addedAt: number
  /** Nota do casal (1–5 corações), só para "já vimos". */
  hearts?: number
}

export interface ListState {
  want: SavedMovie[]
  seen: SavedMovie[]
}

const listStore = createStore<ListState>('pad:lista', { want: [], seen: [] })

const keyOf = (m: { id: number; source: SourceId }) => `${m.source}:${m.id}`

function snapshot(m: CardMovie | SavedMovie): SavedMovie {
  return {
    id: m.id,
    source: m.source,
    title: m.title,
    year: m.year,
    posterPath: m.posterPath,
    genreIds: m.genreIds,
    rating: m.rating,
    addedAt: Date.now(),
  }
}

export function useLists() {
  const state = listStore.useValue()

  const isWanted = useCallback(
    (m: { id: number; source: SourceId }) => state.want.some((x) => keyOf(x) === keyOf(m)),
    [state.want],
  )
  const isSeen = useCallback(
    (m: { id: number; source: SourceId }) => state.seen.some((x) => keyOf(x) === keyOf(m)),
    [state.seen],
  )

  const toggleWant = useCallback((m: CardMovie | SavedMovie) => {
    listStore.write((s) => {
      const exists = s.want.some((x) => keyOf(x) === keyOf(m))
      return {
        ...s,
        want: exists ? s.want.filter((x) => keyOf(x) !== keyOf(m)) : [snapshot(m), ...s.want],
      }
    })
  }, [])

  const toggleSeen = useCallback((m: CardMovie | SavedMovie) => {
    listStore.write((s) => {
      const exists = s.seen.some((x) => keyOf(x) === keyOf(m))
      return {
        want: exists ? s.want : s.want.filter((x) => keyOf(x) !== keyOf(m)),
        seen: exists ? s.seen.filter((x) => keyOf(x) !== keyOf(m)) : [snapshot(m), ...s.seen],
      }
    })
  }, [])

  const addManyWant = useCallback((movies: CardMovie[]) => {
    listStore.write((s) => {
      const keys = new Set([...s.want, ...s.seen].map(keyOf))
      const fresh = movies.filter((m) => !keys.has(keyOf(m))).map(snapshot)
      return { ...s, want: [...fresh, ...s.want] }
    })
  }, [])

  const rate = useCallback((m: { id: number; source: SourceId }, hearts: number) => {
    listStore.write((s) => ({
      ...s,
      seen: s.seen.map((x) => (keyOf(x) === keyOf(m) ? { ...x, hearts } : x)),
    }))
  }, [])

  const remove = useCallback((m: { id: number; source: SourceId }) => {
    listStore.write((s) => ({
      want: s.want.filter((x) => keyOf(x) !== keyOf(m)),
      seen: s.seen.filter((x) => keyOf(x) !== keyOf(m)),
    }))
  }, [])

  const clear = useCallback(() => listStore.write({ want: [], seen: [] }), [])

  /** Junta uma lista recebida (link compartilhado) com a atual, sem duplicar. */
  const merge = useCallback((incoming: ListState) => {
    listStore.write((s) => {
      const seen = new Map(s.seen.map((m) => [keyOf(m), m]))
      for (const m of incoming.seen) {
        const prev = seen.get(keyOf(m))
        seen.set(keyOf(m), prev ? { ...prev, hearts: Math.max(prev.hearts ?? 0, m.hearts ?? 0) || undefined } : m)
      }
      const want = new Map(s.want.map((m) => [keyOf(m), m]))
      for (const m of incoming.want) if (!want.has(keyOf(m))) want.set(keyOf(m), m)
      return {
        want: [...want.values()].filter((m) => !seen.has(keyOf(m))),
        seen: [...seen.values()],
      }
    })
  }, [])

  return { ...state, isWanted, isSeen, toggleWant, toggleSeen, addManyWant, rate, remove, clear, merge }
}

/* ------------------------- Compartilhar a lista por link ------------------------- */

type Packed = [id: number, title: string, year: number | null, poster: string | null, genres: number[], rating: number, hearts?: number]

function pack(m: SavedMovie): Packed {
  const base: Packed = [m.id, m.title, m.year, m.posterPath, m.genreIds, Math.round(m.rating * 10) / 10]
  if (m.hearts) base.push(m.hearts)
  return base
}

function unpack(p: Packed, source: SourceId, i: number): SavedMovie {
  return {
    id: p[0],
    source,
    title: p[1],
    year: p[2],
    posterPath: p[3],
    genreIds: p[4],
    rating: p[5],
    hearts: p[6],
    addedAt: Date.now() - i,
  }
}

/** Gera um código (base64url) com a lista, para mandar por link ao outro celular. */
export function encodeList(want: SavedMovie[], seen: SavedMovie[], source: SourceId): string {
  const json = JSON.stringify({ v: 1, src: source, w: want.map(pack), s: seen.map(pack) })
  const bytes = new TextEncoder().encode(json)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeList(code: string): (ListState & { source: SourceId }) | null {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    const data = JSON.parse(new TextDecoder().decode(bytes)) as { v: number; src: SourceId; w: Packed[]; s: Packed[] }
    if (data.v !== 1 || !Array.isArray(data.w) || !Array.isArray(data.s)) return null
    return {
      source: data.src,
      want: data.w.map((p, i) => unpack(p, data.src, i)),
      seen: data.s.map((p, i) => unpack(p, data.src, i)),
    }
  } catch {
    return null
  }
}

/** IDs já vistos da fonte atual (para esconder das recomendações). */
export function seenIds(list: SavedMovie[], source: SourceId): number[] {
  return list.filter((m) => m.source === source).map((m) => m.id)
}

export function clearAllLocalData() {
  for (const key of ['pad:streamings', 'pad:prefs', 'pad:casal', 'pad:lista']) {
    try {
      window.localStorage.removeItem(key)
    } catch {
      /* ignora */
    }
  }
  window.location.reload()
}
