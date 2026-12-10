'use client'

import { useState } from 'react'
import { useApp } from '@/components/AppProvider'
import type { CoupleResult } from '@/lib/types'
import { encodeSignals, savedIds, tasteSignals, useCoupleState } from './couple'
import { usePrefs, useStreamings } from './stores'
import { useApi } from './useApi'

const cleanName = (s: string) => s.replace(/,/g, ' ').trim()

/**
 * Recomendações do algoritmo do casal a partir do que cada um curtiu
 * (notas em corações, "quero ver" e votos do Match).
 *
 * O "gosto" fica congelado enquanto a tela está aberta: curtir um filme da
 * própria fileira (ou o outro celular mandar novidades) não faz tudo recarregar.
 * `stale` avisa que há gostos novos e `refresh()` aplica.
 */
export function useCoupleRecs({ limit = 18, onlyMine }: { limit?: number; onlyMine?: boolean } = {}) {
  const { mode } = useApp()
  const { doc, ready } = useCoupleState()
  const { prefs } = usePrefs()
  const { ids: providers } = useStreamings()

  const signals = tasteSignals(doc, mode)
  const liked = { a: signals.a.filter((s) => s.w > 0).length, b: signals.b.filter((s) => s.w > 0).length }
  const hasTaste = liked.a + liked.b > 0

  const taste = new URLSearchParams()
  if (signals.a.length) taste.set('a', encodeSignals(signals.a))
  if (signals.b.length) taste.set('b', encodeSignals(signals.b))
  const saved = savedIds(doc, mode)
  if (saved.length) taste.set('excluir', saved.slice(0, 150).join(','))
  const tasteKey = ready && hasTaste ? taste.toString() : null

  // Primeiro gosto visto vira o "fixado"; se tudo for apagado, solta.
  const [pinned, setPinned] = useState<string | null>(null)
  if (tasteKey !== null && pinned === null) setPinned(tasteKey)
  if (tasteKey === null && pinned !== null && ready) setPinned(null)

  const mine = (onlyMine ?? prefs.onlyMine) && providers.length > 0
  const params = new URLSearchParams(pinned ?? '')
  params.set('nomes', `${cleanName(doc.names.a)},${cleanName(doc.names.b)}`)
  if (providers.length) {
    params.set('streamings', providers.join(','))
    if (!mine) params.set('meus', '0')
  }
  params.set('limite', String(limit))
  const api = useApi<CoupleResult>(pinned ? `/api/para-voces?${params}` : null)

  return {
    ...api,
    ready,
    hasTaste,
    /** Quantos "curti" cada pessoa já deu. */
    liked,
    /** Quantos sinais (curtidas e não curtidas) cada pessoa tem. */
    counts: { a: signals.a.length, b: signals.b.length },
    onlyMine: mine,
    stale: Boolean(pinned && tasteKey && pinned !== tasteKey),
    refresh: () => setPinned(tasteKey),
  }
}
