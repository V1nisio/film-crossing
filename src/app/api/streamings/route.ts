import { connection } from 'next/server'
import { errorResponse, json } from '@/lib/api'
import { getSource } from '@/lib/sources'

/** GET /api/streamings — streamings disponíveis na região configurada. */
export async function GET() {
  await connection() // sempre em tempo de requisição (não congela uma resposta no build)
  try {
    const source = getSource()
    return json({ providers: await source.providers(), source: source.id, region: source.region })
  } catch (err) {
    return errorResponse(err)
  }
}
