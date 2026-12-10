import type { NextRequest } from 'next/server'
import { badRequest, cachedJson, errorResponse, intParam, json, providerParams } from '@/lib/api'
import { getEngine } from '@/lib/engine'
import { parseWeights } from '@/lib/engine/weights'
import { getSource } from '@/lib/sources'
import type { MovieDetails } from '@/lib/types'
import { clamp, parseIntList } from '@/lib/utils'

export const maxDuration = 30

/**
 * GET /api/cruzar?ids=157336,122906&balanco=0.5&streamings=8,119&meus=1&excluir=1,2&pesos=tags:0.5
 *
 * `balanco` (0–1): 0 = puxa tudo pro primeiro filme, 1 = pro segundo, 0.5 = meio a meio.
 * Aceita até 4 filmes em `ids` (com 3+ o peso é igual para todos).
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const ids = parseIntList(sp.get('ids')).slice(0, 4)
  if (ids.length < 2) return badRequest('Escolha dois filmes para cruzar.')
  if (new Set(ids).size !== ids.length) return badRequest('Escolha filmes diferentes 😉')

  const balanceRaw = Number.parseFloat(sp.get('balanco') ?? '0.5')
  const balance = clamp(Number.isFinite(balanceRaw) ? balanceRaw : 0.5, 0.05, 0.95)

  try {
    const source = getSource()
    const found = await source.getMovies(ids, { full: true })
    const byId = new Map(found.map((m) => [m.id, m]))
    const refs = ids.map((id) => byId.get(id)).filter((m): m is MovieDetails => Boolean(m))
    if (refs.length !== ids.length) return json({ error: 'Não encontramos um dos filmes.' }, { status: 404 })

    const result = await getEngine(sp.get('motor')).blend(source, refs, {
      ...providerParams(sp),
      exclude: parseIntList(sp.get('excluir')),
      weights: parseWeights(sp.get('pesos')),
      refWeights: refs.length === 2 ? [1 - balance, balance] : undefined,
      limit: Math.min(intParam(sp, 'limite', 24) ?? 24, 40),
    })
    return cachedJson(result, 'medio')
  } catch (err) {
    return errorResponse(err)
  }
}
