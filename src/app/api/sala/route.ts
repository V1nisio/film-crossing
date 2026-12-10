import { isRoomCode, newRoomCode, normalizeRoomCode } from '@/lib/sync/code'
import { clientIp, readJsonBody, syncError, syncJson } from '@/lib/sync/http'
import { applyOp, emptyDoc, sanitizeDoc } from '@/lib/sync/ops'
import { getRoomStore, MAX_DOC_BYTES, SYNC_OFF_MESSAGE } from '@/lib/sync/store'
import type { Who } from '@/lib/sync/types'

/**
 * POST /api/sala — cria a sala do casal.
 * Corpo: { doc?: CoupleDoc (as listas deste aparelho), who?: 'a' | 'b', codigo?: string }
 * `codigo` só é usado para RECRIAR uma sala que sumiu (ex.: o servidor de teste reiniciou).
 */
export async function POST(request: Request) {
  const store = getRoomStore()
  if (!store) return syncJson({ error: SYNC_OFF_MESSAGE, off: true }, 503)

  try {
    if ((await store.hit(`criar:${clientIp(request)}`, 3600)) > 20) {
      return syncJson({ error: 'Muitas salas criadas a partir daqui. Tentem de novo daqui a pouco.' }, 429)
    }
    const body = (await readJsonBody(request, MAX_DOC_BYTES + 10_000)) as { doc?: unknown; who?: unknown; codigo?: unknown }
    const recreate = typeof body.codigo === 'string'
    const code = recreate ? normalizeRoomCode(body.codigo as string) : newRoomCode()
    if (!isRoomCode(code)) return syncJson({ error: 'Código de sala inválido.' }, 400)

    let doc = body.doc ? sanitizeDoc(body.doc) : emptyDoc()
    const who = body.who === 'a' || body.who === 'b' ? (body.who as Who) : undefined
    if (who && !recreate) doc = applyOp(doc, { t: 'join', who, by: who })

    if (!(await store.create(code, doc))) {
      return syncJson({ error: 'Essa sala já existe (ou foi apagada há pouco).', exists: true }, 409)
    }
    return syncJson({ codigo: code, v: 1, doc }, 201)
  } catch (err) {
    return syncError(err)
  }
}
