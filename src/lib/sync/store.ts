import 'server-only'
import { applyOp } from './ops'
import type { CoupleDoc, Op } from './types'

/**
 * ONDE FICAM AS SALAS DO CASAL (servidor)
 *
 * - Upstash Redis (grátis): quando existem UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
 *   (ou KV_REST_API_URL + KV_REST_API_TOKEN, nomes que a integração da Vercel cria).
 * - Memória do servidor: só no computador (npm run dev / npm start), para testar.
 *   Some quando o servidor reinicia — e os celulares recriam a sala sozinhos.
 * - Na Vercel SEM banco configurado a sincronização fica desligada (cada
 *   instância da Vercel tem sua própria memória, então não daria certo).
 *
 * Cada sala é um hash no Redis: { v: versão, doc: JSON do CoupleDoc }.
 * Gravar = ler, aplicar as operações e salvar SÓ se a versão não mudou no meio
 * do caminho (compare-and-set em Lua). Se mudou, tenta de novo.
 */

export interface RoomSnapshot {
  v: number
  doc: CoupleDoc
}

export type PollResult = { status: 'ok'; v: number; doc?: CoupleDoc } | { status: 'missing' } | { status: 'deleted' }
type CasResult = 'ok' | 'conflict' | 'missing' | 'deleted'

export interface RoomStore {
  kind: 'nuvem' | 'memoria'
  /** Versão atual; o documento só vem junto se a versão for diferente de `since`. */
  poll(code: string, since: number): Promise<PollResult>
  /** Cria a sala; false se o código já existe (ou foi apagado há pouco). */
  create(code: string, doc: CoupleDoc): Promise<boolean>
  cas(code: string, expected: number, doc: CoupleDoc): Promise<CasResult>
  /** Apaga deixando uma "lápide" por 30 dias (para o outro celular saber que acabou). */
  remove(code: string): Promise<void>
  /** Contador com janela de tempo (limite de uso). */
  hit(key: string, windowSeconds: number): Promise<number>
}

export class SyncError extends Error {
  status: number
  constructor(message: string, status = 500) {
    super(message)
    this.name = 'SyncError'
    this.status = status
  }
}

/** Sala sem uso por 2 anos é apagada sozinha (o prazo renova a cada mudança). */
const ROOM_TTL = 60 * 60 * 24 * 730
const TOMBSTONE_TTL = 60 * 60 * 24 * 30
/** Tamanho máximo do documento de uma sala (~1 MB dá milhares de filmes). */
export const MAX_DOC_BYTES = 1_000_000

const roomKey = (code: string) => `fc:sala:${code}`

/* ------------------------------- Upstash ------------------------------- */

const LUA_POLL = `
local v = redis.call('HGET', KEYS[1], 'v')
if not v then return nil end
if v == '-1' then return {'-1'} end
if v == ARGV[1] then return {v} end
return {v, redis.call('HGET', KEYS[1], 'doc')}`

const LUA_CREATE = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end
redis.call('HSET', KEYS[1], 'v', '1', 'doc', ARGV[1])
redis.call('EXPIRE', KEYS[1], ARGV[2])
return 1`

const LUA_CAS = `
local v = redis.call('HGET', KEYS[1], 'v')
if not v then return -1 end
if v == '-1' then return -2 end
if v ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'v', ARGV[2], 'doc', ARGV[3])
redis.call('EXPIRE', KEYS[1], ARGV[4])
return 1`

const LUA_HIT = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return n`

function upstashStore(url: string, token: string): RoomStore {
  async function call<T>(command: (string | number)[]): Promise<T> {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      cache: 'no-store',
    })
    const body = (await res.json().catch(() => ({}))) as { result?: T; error?: string }
    if (!res.ok || body.error) {
      console.error('[sala] erro no Upstash:', res.status, body.error)
      throw new SyncError('O banco das salas não respondeu. Tentem de novo em instantes.', 503)
    }
    return body.result as T
  }

  return {
    kind: 'nuvem',
    async poll(code, since) {
      const r = await call<string[] | null>(['EVAL', LUA_POLL, 1, roomKey(code), String(since)])
      if (!r) return { status: 'missing' }
      if (r[0] === '-1') return { status: 'deleted' }
      const v = Number(r[0])
      return r[1] ? { status: 'ok', v, doc: JSON.parse(r[1]) as CoupleDoc } : { status: 'ok', v }
    },
    async create(code, doc) {
      return (await call<number>(['EVAL', LUA_CREATE, 1, roomKey(code), JSON.stringify(doc), ROOM_TTL])) === 1
    },
    async cas(code, expected, doc) {
      const r = await call<number>(['EVAL', LUA_CAS, 1, roomKey(code), String(expected), String(expected + 1), JSON.stringify(doc), ROOM_TTL])
      return r === 1 ? 'ok' : r === 0 ? 'conflict' : r === -2 ? 'deleted' : 'missing'
    },
    async remove(code) {
      const key = roomKey(code)
      await call(['HSET', key, 'v', '-1', 'doc', ''])
      await call(['EXPIRE', key, TOMBSTONE_TTL])
    },
    async hit(key, windowSeconds) {
      return call<number>(['EVAL', LUA_HIT, 1, `fc:limite:${key}`, windowSeconds])
    },
  }
}

/* ------------------------------- Memória ------------------------------- */

interface MemoryRoom {
  v: number
  doc: string
}

const memory = globalThis as typeof globalThis & {
  __fcRooms?: Map<string, MemoryRoom>
  __fcHits?: Map<string, { n: number; until: number }>
}

function memoryStore(): RoomStore {
  const rooms = (memory.__fcRooms ??= new Map())
  const hits = (memory.__fcHits ??= new Map())
  return {
    kind: 'memoria',
    async poll(code, since) {
      const room = rooms.get(code)
      if (!room) return { status: 'missing' }
      if (room.v === -1) return { status: 'deleted' }
      return room.v === since ? { status: 'ok', v: room.v } : { status: 'ok', v: room.v, doc: JSON.parse(room.doc) as CoupleDoc }
    },
    async create(code, doc) {
      if (rooms.has(code)) return false
      rooms.set(code, { v: 1, doc: JSON.stringify(doc) })
      return true
    },
    async cas(code, expected, doc) {
      const room = rooms.get(code)
      if (!room) return 'missing'
      if (room.v === -1) return 'deleted'
      if (room.v !== expected) return 'conflict'
      rooms.set(code, { v: expected + 1, doc: JSON.stringify(doc) })
      return 'ok'
    },
    async remove(code) {
      rooms.set(code, { v: -1, doc: '' })
    },
    async hit(key, windowSeconds) {
      const now = Date.now()
      const cur = hits.get(key)
      const next = !cur || cur.until < now ? { n: 1, until: now + windowSeconds * 1000 } : { n: cur.n + 1, until: cur.until }
      hits.set(key, next)
      return next.n
    },
  }
}

/* ------------------------------- Escolha ------------------------------- */

export function syncCredentials(): { url: string; token: string } | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim()
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim()
  return url && token ? { url, token } : null
}

/** 'nuvem' = Upstash · 'memoria' = só neste computador · null = desligada. */
export function syncMode(): RoomStore['kind'] | null {
  if (syncCredentials()) return 'nuvem'
  return process.env.VERCEL ? null : 'memoria'
}

export function getRoomStore(): RoomStore | null {
  const creds = syncCredentials()
  if (creds) return upstashStore(creds.url, creds.token)
  return syncMode() === 'memoria' ? memoryStore() : null
}

export const SYNC_OFF_MESSAGE =
  'A sincronização ao vivo ainda não foi ligada neste site: falta conectar o banco grátis (Upstash) na Vercel. Veja Ajustes → Sala do casal.'

/* ------------------------------ Atualização ------------------------------ */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Aplica operações na sala com compare-and-set (tenta de novo se os dois mexerem ao mesmo tempo). */
export async function updateRoom(store: RoomStore, code: string, ops: Op[]): Promise<PollResult> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const current = await store.poll(code, -1)
    if (current.status !== 'ok' || !current.doc) return current.status === 'ok' ? { status: 'missing' } : current
    const now = Date.now()
    let doc = current.doc
    for (const op of ops) doc = applyOp(doc, op, now)
    if (JSON.stringify(doc).length > MAX_DOC_BYTES) {
      throw new SyncError('As listas de vocês ficaram grandes demais. Apaguem alguns filmes antigos.', 413)
    }
    const result = await store.cas(code, current.v, doc)
    if (result === 'ok') return { status: 'ok', v: current.v + 1, doc }
    if (result !== 'conflict') return { status: result }
    await sleep(25 + Math.random() * 50 * (attempt + 1))
  }
  throw new SyncError('Os dois mexeram ao mesmo tempo e não deu para salvar. Tentem de novo.', 409)
}
