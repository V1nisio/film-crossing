import type { NextRequest } from 'next/server'
import { isRoomCode, normalizeRoomCode } from '@/lib/sync/code'
import { clientIp, readJsonBody, syncError, syncJson } from '@/lib/sync/http'
import { LIMITS, sanitizeOp } from '@/lib/sync/ops'
import { getRoomStore, MAX_DOC_BYTES, SYNC_OFF_MESSAGE, updateRoom, type PollResult } from '@/lib/sync/store'
import type { Op } from '@/lib/sync/types'

/**
 * Sala do casal:
 *   GET    /api/sala/abcd-efgh-jkmn?v=12  → { v } (nada mudou) ou { v, doc } (mudou)
 *   POST   /api/sala/abcd-efgh-jkmn       → { ops: Op[] } aplica mudanças e devolve { v, doc }
 *   DELETE /api/sala/abcd-efgh-jkmn       → apaga a sala do servidor
 * Os celulares chamam o GET a cada poucos segundos (só enquanto o app está aberto).
 */

async function open(ctx: RouteContext<'/api/sala/[codigo]'>) {
  const code = normalizeRoomCode((await ctx.params).codigo)
  const store = getRoomStore()
  return { code, store, valid: isRoomCode(code) }
}

function fromResult(r: PollResult): Response {
  if (r.status === 'missing') return syncJson({ error: 'Essa sala não existe (ou expirou).', missing: true }, 404)
  if (r.status === 'deleted') return syncJson({ error: 'Essa sala foi apagada.', deleted: true }, 410)
  return syncJson(r.doc ? { v: r.v, doc: r.doc } : { v: r.v })
}

export async function GET(request: NextRequest, ctx: RouteContext<'/api/sala/[codigo]'>) {
  const { code, store, valid } = await open(ctx)
  if (!store) return syncJson({ error: SYNC_OFF_MESSAGE, off: true }, 503)
  if (!valid) return syncJson({ error: 'Código de sala inválido.' }, 400)
  try {
    const since = Number.parseInt(request.nextUrl.searchParams.get('v') ?? '', 10)
    return fromResult(await store.poll(code, Number.isFinite(since) ? since : -1))
  } catch (err) {
    return syncError(err)
  }
}

export async function POST(request: NextRequest, ctx: RouteContext<'/api/sala/[codigo]'>) {
  const { code, store, valid } = await open(ctx)
  if (!store) return syncJson({ error: SYNC_OFF_MESSAGE, off: true }, 503)
  if (!valid) return syncJson({ error: 'Código de sala inválido.' }, 400)
  try {
    if ((await store.hit(`gravar:${clientIp(request)}`, 60)) > 180) {
      return syncJson({ error: 'Calma! Muitas mudanças por minuto. Tentem de novo já já.' }, 429)
    }
    const body = (await readJsonBody(request, MAX_DOC_BYTES + 50_000)) as { ops?: unknown }
    const raw = Array.isArray(body.ops) ? body.ops.slice(0, LIMITS.opsPerRequest) : []
    const ops = raw.map((o) => sanitizeOp(o)).filter((o): o is Op => o !== null)
    if (!ops.length) return syncJson({ error: 'Nenhuma mudança válida.' }, 400)
    return fromResult(await updateRoom(store, code, ops))
  } catch (err) {
    return syncError(err)
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<'/api/sala/[codigo]'>) {
  const { code, store, valid } = await open(ctx)
  if (!store) return syncJson({ error: SYNC_OFF_MESSAGE, off: true }, 503)
  if (!valid) return syncJson({ error: 'Código de sala inválido.' }, 400)
  try {
    await store.remove(code)
    return syncJson({ ok: true })
  } catch (err) {
    return syncError(err)
  }
}
