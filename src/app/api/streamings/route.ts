import { connection } from 'next/server'
import { cachedJson, errorResponse } from '@/lib/api'
import { getSource } from '@/lib/sources'

/** GET /api/streamings — streamings disponíveis na região configurada. */
export async function GET() {
  await connection() // sempre em tempo de requisição (não congela uma resposta no build)
  try {
    const source = getSource()
    return cachedJson({ providers: await source.providers(), source: source.id, region: source.region }, 'longo')
  } catch (err) {
    return errorResponse(err)
  }
}
