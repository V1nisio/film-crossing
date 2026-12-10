import 'server-only'
import { SyncError } from './store'

/** Helpers HTTP das rotas da sala (src/app/api/sala/**). Nada aqui pode ir para cache. */

const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' }

export function syncJson<T>(data: T, status = 200): Response {
  return Response.json(data, { status, headers: NO_STORE })
}

export function syncError(err: unknown): Response {
  if (err instanceof SyncError) return syncJson({ error: err.message }, err.status)
  console.error('[sala] erro inesperado:', err)
  return syncJson({ error: 'Algo deu errado do nosso lado. Tenta de novo?' }, 500)
}

/** Lê o corpo JSON com limite de tamanho. */
export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  const text = await request.text()
  if (text.length > maxBytes) throw new SyncError('Pedido grande demais.', 413)
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw new SyncError('Pedido inválido.', 400)
  }
}

/** IP de quem chamou (a Vercel preenche o x-forwarded-for). Usado só para limitar abusos. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local'
}
