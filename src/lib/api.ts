import 'server-only'
import { SourceError } from '@/lib/sources'
import { parseIntList } from '@/lib/utils'

/** Helpers das rotas de API (src/app/api/**). */

export function json<T>(data: T, init?: ResponseInit): Response {
  return Response.json(data, init)
}

export function errorResponse(err: unknown): Response {
  if (err instanceof SourceError) {
    return Response.json({ error: err.message }, { status: err.status })
  }
  console.error('[api] erro inesperado:', err)
  return Response.json({ error: 'Algo deu errado do nosso lado. Tenta de novo?' }, { status: 500 })
}

export function badRequest(message: string): Response {
  return Response.json({ error: message }, { status: 400 })
}

/** Lê streamings + "só nos nossos" dos parâmetros. */
export function providerParams(sp: URLSearchParams): { providers: number[]; onlyProviders: boolean } {
  const providers = parseIntList(sp.get('streamings'))
  const onlyProviders = sp.get('meus') !== '0' && providers.length > 0
  return { providers, onlyProviders }
}

export function intParam(sp: URLSearchParams, key: string, fallback?: number): number | undefined {
  const n = Number.parseInt(sp.get(key) ?? '', 10)
  return Number.isFinite(n) ? n : fallback
}
