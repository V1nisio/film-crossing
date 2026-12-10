import 'server-only'
import { SourceError } from '@/lib/sources'
import { parseIntList } from '@/lib/utils'

/** Helpers das rotas de API (src/app/api/**). */

export function json<T>(data: T, init?: ResponseInit): Response {
  return Response.json(data, init)
}

/**
 * Quanto tempo uma resposta de sucesso pode ficar em cache. A resposta só depende da URL
 * (nada de dados de quem pede), então a CDN da Vercel pode guardar e servir para os dois.
 * - curto: muda ao longo do dia (em alta);
 * - medio: buscas, descobertas e recomendações;
 * - longo: detalhes de um filme e lista de streamings.
 * Erros nunca vão para o cache (use json/errorResponse para eles).
 */
const CACHE_PROFILES = {
  curto: 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400',
  medio: 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400',
  longo: 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
} as const

export function cachedJson<T>(data: T, profile: keyof typeof CACHE_PROFILES): Response {
  return Response.json(data, { headers: { 'Cache-Control': CACHE_PROFILES[profile] } })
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
