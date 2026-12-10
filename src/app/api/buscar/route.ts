import type { NextRequest } from 'next/server'
import { cachedJson, errorResponse, intParam } from '@/lib/api'
import { getSource } from '@/lib/sources'

/** GET /api/buscar?q=amelie&ano=2001 — busca filmes pelo título. */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const q = (sp.get('q') ?? '').trim()
  if (q.length < 2) return cachedJson({ results: [] }, 'longo')
  try {
    const results = await getSource().search(q, { year: intParam(sp, 'ano') })
    return cachedJson({ results }, 'medio')
  } catch (err) {
    return errorResponse(err)
  }
}
