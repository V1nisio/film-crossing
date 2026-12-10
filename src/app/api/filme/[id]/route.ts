import type { NextRequest } from 'next/server'
import { badRequest, cachedJson, errorResponse, json } from '@/lib/api'
import { getSource } from '@/lib/sources'

/** GET /api/filme/123 — detalhes completos de um filme. */
export async function GET(_request: NextRequest, ctx: RouteContext<'/api/filme/[id]'>) {
  const { id } = await ctx.params
  const movieId = Number.parseInt(id, 10)
  if (!Number.isFinite(movieId)) return badRequest('ID de filme inválido.')
  try {
    const movie = await getSource().getMovie(movieId, { full: true })
    if (!movie) return json({ error: 'Filme não encontrado.' }, { status: 404 })
    return cachedJson({ movie }, 'longo')
  } catch (err) {
    return errorResponse(err)
  }
}
