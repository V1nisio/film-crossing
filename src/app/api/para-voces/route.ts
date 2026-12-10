import type { NextRequest } from 'next/server'
import { cachedJson, errorResponse, intParam, providerParams } from '@/lib/api'
import { getCoupleEngine } from '@/lib/engine'
import { MAX_SIGNALS } from '@/lib/engine/taste'
import { parseWeights } from '@/lib/engine/weights'
import { getSource } from '@/lib/sources'
import type { TasteSignal } from '@/lib/types'
import { clamp, parseIntList } from '@/lib/utils'

export const maxDuration = 30

/**
 * Lê "550:1,13:0.7,680:-0.9" → sinais de gosto. Entradas inválidas (sem peso, peso fora de
 * [-1, 1] ou zero, id inválido) são ignoradas; o mesmo filme repetido fica com o sinal mais forte.
 */
function parseSignals(value: string | null): TasteSignal[] {
  if (!value) return []
  const byId = new Map<number, TasteSignal>()
  for (const entry of value.split(',')) {
    const m = /^\s*(\d+)\s*:\s*(-?\d+(?:\.\d+)?)\s*$/.exec(entry)
    if (!m) continue
    const id = Number.parseInt(m[1], 10)
    const w = Number.parseFloat(m[2])
    if (!id || !Number.isFinite(w) || w === 0 || Math.abs(w) > 1) continue
    const prev = byId.get(id)
    // O cliente manda os mais fortes/recentes primeiro: passou do limite, ignora o resto.
    if (!prev && byId.size >= MAX_SIGNALS) break
    if (!prev || Math.abs(w) > Math.abs(prev.w)) byId.set(id, { id, w })
  }
  return [...byId.values()]
}

function parseNames(value: string | null): { a: string; b: string } {
  const clean = (s: string | undefined) =>
    (s ?? '')
      .replace(/[\p{C}<>]/gu, '')
      .trim()
      .slice(0, 24)
  const [a, b] = (value ?? '').split(',')
  return { a: clean(a) || 'Pessoa 1', b: clean(b) || 'Pessoa 2' }
}

/**
 * GET /api/para-voces?a=550:1,13:0.7,680:-0.9&b=...&nomes=Evinha,Vini&streamings=8,119&meus=1&excluir=1,2&limite=18
 *
 * "Feito pra vocês": aprende o gosto de cada pessoa a partir dos sinais (id:peso, peso de -1 a 1)
 * e recomenda o que agrada aos dois. Sem nenhum "curti" ainda → 200 com `results: []` e
 * `meta.coldStart = true`. Aceita `pesos=` (Laboratório) e `motor=` como as outras rotas.
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  try {
    const source = getSource()
    const result = await getCoupleEngine(sp.get('motor')).couple(
      source,
      { a: parseSignals(sp.get('a')), b: parseSignals(sp.get('b')) },
      {
        ...providerParams(sp),
        exclude: parseIntList(sp.get('excluir')),
        weights: parseWeights(sp.get('pesos')),
        limit: clamp(intParam(sp, 'limite', 18) ?? 18, 1, 40),
        names: parseNames(sp.get('nomes')),
      },
    )
    return cachedJson(result, 'medio')
  } catch (err) {
    return errorResponse(err)
  }
}
