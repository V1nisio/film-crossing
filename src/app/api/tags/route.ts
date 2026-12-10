import type { NextRequest } from 'next/server'
import { cachedJson, errorResponse } from '@/lib/api'
import { getSource } from '@/lib/sources'

/** GET /api/tags?q=viagem — procura temas (keywords) para filtrar. */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') ?? '').trim()
  if (q.length < 2) return cachedJson({ tags: [] }, 'longo')
  try {
    return cachedJson({ tags: await getSource().findTags(q) }, 'longo')
  } catch (err) {
    return errorResponse(err)
  }
}
