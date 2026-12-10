import { connection } from 'next/server'
import { config, currentSourceId } from '@/lib/config'
import { json } from '@/lib/api'
import { listEngines } from '@/lib/engine'

/** GET /api/status — modo atual (tmdb/demo), região e algoritmos disponíveis. */
export async function GET() {
  await connection()
  return json({
    source: currentSourceId(),
    region: config.region,
    language: config.language,
    engine: config.engine,
    engines: listEngines(),
  })
}
