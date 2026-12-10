'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { clearCoupleData } from './couple'

/**
 * Preferências guardadas NO NAVEGADOR (localStorage): streamings e filtros.
 * As listas, notas e nomes do casal ficam em ./couple.ts (que também
 * sincroniza os dois celulares ao vivo quando existe uma sala).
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

/** Netflix (8), Disney+ (337) e Prime Video (119): os que o casal assina (IDs do TMDB). */
export const DEFAULT_STREAMINGS = [8, 337, 119]

const streamingsStore = createStore<{ ids: number[] }>('pad:streamings', { ids: DEFAULT_STREAMINGS })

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

/** Apaga tudo deste aparelho: listas, notas, nomes, streamings e preferências. */
export function clearAllLocalData() {
  clearCoupleData()
  for (const key of ['pad:streamings', 'pad:prefs']) {
    try {
      window.localStorage.removeItem(key)
    } catch {
      /* ignora */
    }
  }
  window.location.reload()
}
