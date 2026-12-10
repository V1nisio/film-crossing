import { connection } from 'next/server'
import { cachedJson, errorResponse } from '@/lib/api'
import { getSource } from '@/lib/sources'

/** GET /api/tendencias — filmes em alta na semana. */
export async function GET() {
  await connection()
  try {
    return cachedJson({ results: await getSource().trending() }, 'curto')
  } catch (err) {
    return errorResponse(err)
  }
}
