'use client'

import { useCallback, useEffect, useState } from 'react'

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((body as { error?: string })?.error || `Erro ${res.status}`)
  return body as T
}

export interface ApiState<T> {
  data: T | undefined
  error: string | undefined
  loading: boolean
  /** Último dado carregado (útil para não "piscar" a tela ao trocar filtros). */
  previous: T | undefined
  reload: () => void
}

/** Busca JSON quando `url` muda (null = não buscar). Cancela requisições antigas. */
export function useApi<T>(url: string | null): ApiState<T> {
  const [nonce, setNonce] = useState(0)
  const [state, setState] = useState<{ key: string | null; data?: T; error?: string; last?: T }>({ key: null })
  const key = url ? `${url}#${nonce}` : null

  useEffect(() => {
    if (!url || !key) return
    const ctrl = new AbortController()
    fetchJson<T>(url, { signal: ctrl.signal })
      .then((data) => setState({ key, data, last: data }))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setState((s) => ({ key, error: err instanceof Error ? err.message : 'Erro ao carregar', last: s.last }))
      })
    return () => ctrl.abort()
  }, [url, key])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const current = state.key === key
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : undefined,
    loading: Boolean(key) && !current,
    previous: state.last,
    reload,
  }
}

/** Valor "atrasado" (debounce) — evita uma busca por tecla digitada. */
export function useDebounced<T>(value: T, ms = 250): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}
