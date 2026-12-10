import type { NextRequest } from 'next/server'
import { cachedJson, errorResponse } from '@/lib/api'
import { filtersFromParams } from '@/lib/filters'
import { getSource } from '@/lib/sources'
import { parseIntList } from '@/lib/utils'

/**
 * GET /api/descobrir?generos=10749,35&modo=and&streamings=8|119&paises=KR&de=2000&ate=2020
 *   &nota=7&duracaoMax=120&idioma=ko&ordem=avaliacao&pagina=2&excluir=1,2,3
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const filters = filtersFromParams(sp)
  const exclude = new Set(parseIntList(sp.get('excluir')))
  try {
    const page = await getSource().discover(filters)
    if (exclude.size) page.results = page.results.filter((m) => !exclude.has(m.id))
    return cachedJson(page, 'medio')
  } catch (err) {
    return errorResponse(err)
  }
}
