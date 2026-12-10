import type { NextRequest } from 'next/server'
import { errorResponse, json } from '@/lib/api'
import { getSource } from '@/lib/sources'

/** GET /api/tags?q=viagem — procura temas (keywords) para filtrar. */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') ?? '').trim()
  if (q.length < 2) return json({ tags: [] })
  try {
    return json({ tags: await getSource().findTags(q) })
  } catch (err) {
    return errorResponse(err)
  }
}
