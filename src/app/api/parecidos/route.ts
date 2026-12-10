import type { NextRequest } from 'next/server'
import { badRequest, cachedJson, errorResponse, intParam, json, providerParams } from '@/lib/api'
import { getEngine } from '@/lib/engine'
import { parseWeights } from '@/lib/engine/weights'
import { getSource } from '@/lib/sources'
import { parseIntList } from '@/lib/utils'

export const maxDuration = 30

/** GET /api/parecidos?id=123&streamings=8,119&meus=1&excluir=4,5&pesos=genres:0.4 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const id = intParam(sp, 'id')
  if (!id) return badRequest('Escolha um filme de referência.')
  try {
    const source = getSource()
    const ref = await source.getMovie(id, { full: true })
    if (!ref) return json({ error: 'Filme não encontrado.' }, { status: 404 })
    const result = await getEngine(sp.get('motor')).similar(source, ref, {
      ...providerParams(sp),
      exclude: parseIntList(sp.get('excluir')),
      weights: parseWeights(sp.get('pesos')),
      limit: Math.min(intParam(sp, 'limite', 24) ?? 24, 40),
    })
    return cachedJson(result, 'medio')
  } catch (err) {
    return errorResponse(err)
  }
}
