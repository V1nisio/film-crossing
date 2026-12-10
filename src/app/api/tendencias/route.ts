import { connection } from 'next/server'
import { errorResponse, json } from '@/lib/api'
import { getSource } from '@/lib/sources'

/** GET /api/tendencias — filmes em alta na semana. */
export async function GET() {
  await connection()
  try {
    return json({ results: await getSource().trending() })
  } catch (err) {
    return errorResponse(err)
  }
}
