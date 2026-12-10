'use client'

import { useSyncExternalStore } from 'react'
import { isRoomCode, normalizeRoomCode } from '@/lib/sync/code'
import { applyOp, DEFAULT_NAMES, emptyDoc, keyOf, sanitizeDoc, sanitizeOp, sanitizeSnap, snap } from '@/lib/sync/ops'
import {
  otherOf,
  PEOPLE,
  WISHLIST_ID,
  type CoupleDoc,
  type ListItem,
  type MovieSnap,
  type Op,
  type ReactionValue,
  type SeenItem,
  type Who,
} from '@/lib/sync/types'
import type { SourceId } from '@/lib/types'

/**
 * DADOS DO CASAL NO NAVEGADOR + SINCRONIZAÇÃO AO VIVO
 *
 * - Sem sala: tudo fica no localStorage deste aparelho (como antes).
 * - Com sala: cada mudança é aplicada na hora aqui (a tela não espera a rede),
 *   enviada ao servidor e confirmada. A cada ~2 s (só com o app aberto) o
 *   celular pergunta "mudou algo?"; se o outro mexeu, chega o documento novo e
 *   as mudanças locais ainda não confirmadas são reaplicadas por cima.
 * - Sem internet: as mudanças ficam numa fila (também salva) e vão quando voltar.
 */

export type SyncStatus = 'local' | 'conectando' | 'ao-vivo' | 'offline' | 'erro'

export interface RoomInfo {
  code: string
  /** Última versão do servidor que este aparelho conhece. */
  v: number
}

export interface CoupleState {
  /** false até ler o localStorage (no servidor e no primeiro desenho). */
  ready: boolean
  doc: CoupleDoc
  /** Quem usa este aparelho (null = aparelho dos dois / não escolhido). */
  me: Who | null
  room: RoomInfo | null
  status: SyncStatus
  lastSync: number | null
  error: string | null
  /** Mudanças ainda não confirmadas pelo servidor. */
  pending: number
}

export interface Toast {
  id: string
  who?: Who
  text: string
}

const KEYS = {
  doc: 'pad:dados',
  room: 'pad:sala',
  me: 'pad:eu',
  pending: 'pad:pendentes',
  legacyList: 'pad:lista',
  legacyNames: 'pad:casal',
}

const isBrowser = typeof window !== 'undefined'
const isWho = (x: unknown): x is Who => x === 'a' || x === 'b'

const SERVER_STATE: CoupleState = {
  ready: false,
  doc: emptyDoc(DEFAULT_NAMES, 0),
  me: null,
  room: null,
  status: 'local',
  lastSync: null,
  error: null,
  pending: 0,
}

let state: CoupleState = SERVER_STATE
let loaded = false
let booted = false
const listeners = new Set<() => void>()
const toastListeners = new Set<(t: Toast) => void>()

/* Controle da sincronização */
let inflight: Op[] = []
let pending: Op[] = []
let flushing = false
let polling = false
let recreating = false
let flushTimer: number | undefined
let pollTimer: number | undefined
let retryTimer: number | undefined
let failures = 0
let lastChange = 0
let lastInteraction = 0
let lastPollAt = 0
/** IDs do histórico já vistos (para avisar só do que é novo). null = ainda sem base. */
let knownActivity: Set<string> | null = null

/** Sem mexer no app por 10 min, para de perguntar ao servidor (economiza o plano grátis). */
const IDLE_PAUSE = 10 * 60_000

function emit() {
  listeners.forEach((l) => l())
}

function setState(patch: Partial<CoupleState>) {
  state = { ...state, ...patch }
  emit()
}

/* ------------------------------- Armazenamento ------------------------------- */

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null || value === undefined) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* armazenamento cheio ou bloqueado: segue só na memória */
  }
}

function savePending() {
  write(KEYS.pending, inflight.length + pending.length ? [...inflight, ...pending] : null)
}

/** Converte a lista do formato antigo (want/seen + nota do casal) para o novo. */
function migrateLegacy(): CoupleDoc | null {
  const legacy = read<{ want?: unknown[]; seen?: unknown[] }>(KEYS.legacyList)
  const names = read<{ a?: string; b?: string }>(KEYS.legacyNames)
  if (!legacy && !names) return null
  const now = Date.now()
  const doc = emptyDoc({ a: names?.a || DEFAULT_NAMES.a, b: names?.b || DEFAULT_NAMES.b }, now)
  for (const raw of legacy?.want ?? []) {
    const s = sanitizeSnap(raw)
    const addedAt = (raw as { addedAt?: number })?.addedAt ?? now
    if (s) doc.lists[0].items.push({ ...s, addedAt, wants: [] })
  }
  for (const raw of legacy?.seen ?? []) {
    const s = sanitizeSnap(raw)
    const hearts = (raw as { hearts?: number })?.hearts
    const seenAt = (raw as { addedAt?: number })?.addedAt ?? now
    // A nota antiga era "do casal": vira a nota dos dois.
    if (s) doc.seen.push({ ...s, seenAt, ratings: hearts ? { a: hearts, b: hearts } : {} })
  }
  return sanitizeDoc(doc, now)
}

function loadOnce() {
  if (loaded || !isBrowser) return
  loaded = true
  let doc: CoupleDoc
  const stored = read<unknown>(KEYS.doc)
  if (stored) {
    doc = sanitizeDoc(stored)
  } else {
    doc = migrateLegacy() ?? emptyDoc()
    write(KEYS.doc, doc)
    write(KEYS.legacyList, null)
    write(KEYS.legacyNames, null)
  }
  const me = read<unknown>(KEYS.me)
  const room = read<RoomInfo>(KEYS.room)
  const validRoom = room && typeof room.code === 'string' && isRoomCode(room.code) ? { code: room.code, v: Number(room.v) || 0 } : null
  pending = validRoom ? (read<unknown[]>(KEYS.pending) ?? []).map((o) => sanitizeOp(o)).filter((o): o is Op => o !== null) : []
  lastChange = lastInteraction = Date.now()
  state = {
    ...SERVER_STATE,
    ready: true,
    doc,
    me: isWho(me) ? me : null,
    room: validRoom,
    status: validRoom ? 'conectando' : 'local',
    pending: pending.length,
  }
}

/* ---------------------------------- Assinatura ---------------------------------- */

function getSnapshot(): CoupleState {
  loadOnce()
  return state
}

function getServerSnapshot(): CoupleState {
  return SERVER_STATE
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  boot()
  return () => {
    listeners.delete(listener)
  }
}

function boot() {
  if (booted || !isBrowser) return
  booted = true
  loadOnce()

  // Outra aba deste navegador mexeu nos dados.
  window.addEventListener('storage', (e) => {
    if (e.key === KEYS.doc && e.newValue) {
      try {
        setState({ doc: sanitizeDoc(JSON.parse(e.newValue)) })
      } catch {
        /* ignora */
      }
    } else if (e.key === KEYS.me) {
      const me = e.newValue ? (JSON.parse(e.newValue) as unknown) : null
      setState({ me: isWho(me) ? me : null })
    } else if (e.key === KEYS.room && !e.newValue && state.room) {
      stopSync()
      setState({ room: null, status: 'local' })
    }
  })

  const wake = () => {
    const now = Date.now()
    const wasIdle = now - lastInteraction > IDLE_PAUSE
    lastInteraction = now
    if (!state.room || document.hidden) return
    if (wasIdle || !pollTimer || now - lastPollAt > 5000) schedulePoll(0)
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake()
  })
  window.addEventListener('focus', wake)
  window.addEventListener('online', () => {
    wake()
    scheduleFlush(0)
  })
  let lastPointer = 0
  const onInteract = () => {
    const now = Date.now()
    if (now - lastPointer < 2000) return
    lastPointer = now
    wake()
  }
  window.addEventListener('pointerdown', onInteract, { passive: true })
  window.addEventListener('keydown', onInteract, { passive: true })

  if (state.room) {
    schedulePoll(0)
    if (pending.length) scheduleFlush(0)
  }
}

/* --------------------------------- Sincronização --------------------------------- */

function stopSync() {
  window.clearTimeout(pollTimer)
  window.clearTimeout(flushTimer)
  window.clearTimeout(retryTimer)
  pollTimer = flushTimer = retryTimer = undefined
  inflight = []
  pending = []
  knownActivity = null
  failures = 0
  write(KEYS.pending, null)
}

function scheduleFlush(delay = 40) {
  window.clearTimeout(flushTimer)
  flushTimer = window.setTimeout(() => void flush(), delay)
}

function schedulePoll(delay?: number) {
  window.clearTimeout(pollTimer)
  pollTimer = undefined
  if (!state.room || document.hidden) return
  if (Date.now() - lastInteraction > IDLE_PAUSE) return // pausado até mexerem de novo
  const sinceChange = Date.now() - lastChange
  // Ritmo: 2 s logo depois de alguma mudança, 5 s com a sala calma, 10 s parada há mais de 5 min.
  // Tocar na tela já pergunta na hora (ver wake), então a sensação continua de tempo real.
  const base = sinceChange < 60_000 ? 2000 : sinceChange < 5 * 60_000 ? 5000 : 10_000
  const wait = delay ?? base + Math.min(failures, 5) * 3000
  pollTimer = window.setTimeout(() => void poll(), wait)
}

function failure(message?: string) {
  failures++
  const offline = typeof navigator !== 'undefined' && !navigator.onLine
  setState({ status: offline ? 'offline' : 'erro', error: message ?? (offline ? 'Sem internet agora.' : 'Não deu para falar com o servidor.') })
  if (pending.length) {
    window.clearTimeout(retryTimer)
    retryTimer = window.setTimeout(() => scheduleFlush(0), Math.min(30_000, 2000 * 2 ** Math.min(failures, 4)))
  }
}

/** Chegou um documento novo do servidor: adota e reaplica o que ainda não foi confirmado. */
function acceptServer(v: number, raw: unknown) {
  const room = state.room
  if (!room || v < room.v) return
  const serverDoc = sanitizeDoc(raw)
  let doc = serverDoc
  for (const op of [...inflight, ...pending]) doc = applyOp(doc, op)

  // Avisos: só do que é novo e feito pelo outro celular.
  const ids = serverDoc.activity.map((a) => a.id)
  if (knownActivity) {
    const fresh = serverDoc.activity.filter((a) => !knownActivity!.has(a.id) && (!state.me || a.who !== state.me))
    fresh
      .slice(0, 3)
      .reverse()
      .forEach((a) => toastListeners.forEach((l) => l({ id: a.id, who: a.who, text: a.text })))
  }
  knownActivity = new Set(ids)

  if (serverDoc.updatedAt !== state.doc.updatedAt) lastChange = Date.now()
  const nextRoom = { code: room.code, v }
  write(KEYS.room, nextRoom)
  write(KEYS.doc, doc)
  failures = 0
  setState({ doc, room: nextRoom, status: 'ao-vivo', lastSync: Date.now(), error: null, pending: inflight.length + pending.length })
}

async function flush() {
  const room = state.room
  if (!room || flushing || recreating || !pending.length) return
  flushing = true
  inflight = pending
  pending = []
  try {
    const res = await fetch(`/api/sala/${room.code}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ops: inflight }),
    })
    const body = (await res.json().catch(() => ({}))) as { v?: number; doc?: unknown; error?: string }
    if (state.room?.code !== room.code) {
      inflight = []
      return
    }
    if (res.ok && body.doc && typeof body.v === 'number') {
      inflight = []
      acceptServer(body.v, body.doc)
    } else if (res.status === 404) {
      pending = [...inflight, ...pending]
      inflight = []
      await recreateRoom()
    } else if (res.status === 410) {
      inflight = []
      roomGone('A sala foi apagada. As listas continuam salvas neste celular.')
    } else if (res.status === 400 || res.status === 413) {
      // Mudança recusada pelo servidor: descarta e mostra o motivo.
      inflight = []
      setState({ error: body.error ?? 'O servidor recusou a mudança.' })
    } else {
      pending = [...inflight, ...pending]
      inflight = []
      failure(body.error)
    }
  } catch {
    pending = [...inflight, ...pending]
    inflight = []
    failure()
  } finally {
    flushing = false
    savePending()
    setState({ pending: inflight.length + pending.length })
    if (pending.length && failures === 0) scheduleFlush()
  }
}

async function poll() {
  const room = state.room
  if (!room || polling) return schedulePoll()
  polling = true
  lastPollAt = Date.now()
  try {
    const res = await fetch(`/api/sala/${room.code}?v=${room.v}`, { cache: 'no-store' })
    const body = (await res.json().catch(() => ({}))) as { v?: number; doc?: unknown; error?: string; off?: boolean }
    if (state.room?.code !== room.code) return
    if (res.ok && typeof body.v === 'number') {
      if (body.doc) acceptServer(body.v, body.doc)
      else {
        failures = 0
        if (knownActivity === null) knownActivity = new Set(state.doc.activity.map((a) => a.id))
        setState({ status: 'ao-vivo', lastSync: Date.now(), error: null })
      }
      if (pending.length) scheduleFlush(0)
    } else if (res.status === 404) {
      await recreateRoom()
    } else if (res.status === 410) {
      roomGone('A sala foi apagada. As listas continuam salvas neste celular.')
    } else {
      failure(body.error)
    }
  } catch {
    failure()
  } finally {
    polling = false
    schedulePoll()
  }
}

/** A sala sumiu do servidor (ex.: servidor de teste reiniciou): recria com o que este celular tem. */
async function recreateRoom() {
  const room = state.room
  if (!room || recreating) return
  recreating = true
  try {
    const res = await fetch('/api/sala', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo: room.code, doc: state.doc }),
    })
    const body = (await res.json().catch(() => ({}))) as { v?: number; doc?: unknown; error?: string }
    if (res.status === 201 && body.doc && typeof body.v === 'number') {
      // O documento enviado já tinha as mudanças pendentes.
      inflight = []
      pending = []
      savePending()
      state = { ...state, room: { code: room.code, v: 0 } }
      acceptServer(body.v, body.doc)
    } else if (res.status !== 409) {
      failure(body.error)
    }
    // 409: o outro celular recriou primeiro (ou a sala foi apagada) — o próximo poll resolve.
  } catch {
    failure()
  } finally {
    recreating = false
  }
}

function roomGone(message: string) {
  stopSync()
  write(KEYS.room, null)
  setState({ room: null, status: 'local', error: message, pending: 0 })
}

/* ------------------------------------ Ações ------------------------------------ */

function dispatch(op: Op) {
  loadOnce()
  const full: Op = op.by || !state.me ? op : { ...op, by: state.me }
  const doc = applyOp(state.doc, full)
  lastChange = lastInteraction = Date.now()
  write(KEYS.doc, doc)
  if (state.room) {
    pending.push(full)
    savePending()
    setState({ doc, pending: inflight.length + pending.length })
    scheduleFlush()
    if (!pollTimer) schedulePoll()
  } else {
    setState({ doc })
  }
}

type MovieLike = MovieSnap

function findWish(doc: CoupleDoc, m: { id: number; source: SourceId }): ListItem | undefined {
  const key = keyOf(m)
  return doc.lists.find((l) => l.id === WISHLIST_ID)?.items.find((i) => keyOf(i) === key)
}

function newListId(): string {
  return `l-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

async function postJson<T>(url: string, body: unknown, method = 'POST'): Promise<{ ok: boolean; status: number; body: T & { error?: string } }> {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const json = (await res.json().catch(() => ({}))) as T & { error?: string }
  return { ok: res.ok, status: res.status, body: json }
}

export const couple = {
  dispatch,

  /** Coração de "quero ver": cada um marca o seu. Some da lista quando ninguém mais quer. */
  toggleHeart(m: MovieLike) {
    const item = findWish(state.doc, m)
    const me = state.me
    const key = keyOf(m)
    if (!item) return dispatch({ t: 'add', list: WISHLIST_ID, movie: snap(m), wants: me ? [me] : [] })
    if (!me) return dispatch({ t: 'remove', list: WISHLIST_ID, key })
    if (!item.wants.includes(me)) return dispatch({ t: 'want', list: WISHLIST_ID, key, who: me, on: true })
    if (item.wants.some((w) => w !== me)) return dispatch({ t: 'want', list: WISHLIST_ID, key, who: me, on: false })
    return dispatch({ t: 'remove', list: WISHLIST_ID, key })
  },

  addToList(listId: string, m: MovieLike, wants?: Who[]) {
    dispatch({ t: 'add', list: listId, movie: snap(m), wants: wants ?? (state.me ? [state.me] : []) })
  },

  addMany(listId: string, movies: MovieLike[], wants?: Who[]) {
    for (const m of movies) dispatch({ t: 'add', list: listId, movie: snap(m), wants: wants ?? (state.me ? [state.me] : []) })
  },

  removeFromList(listId: string, m: { id: number; source: SourceId }) {
    dispatch({ t: 'remove', list: listId, key: keyOf(m) })
  },

  setWant(listId: string, m: { id: number; source: SourceId }, who: Who, on: boolean) {
    dispatch({ t: 'want', list: listId, key: keyOf(m), who, on })
  },

  /** Cria uma lista e devolve o id. */
  createList(name: string, emoji: string): string {
    const id = newListId()
    dispatch({ t: 'newList', id, name: name.trim().slice(0, 40) || 'Nova lista', emoji })
    return id
  },

  editList(id: string, patch: { name?: string; emoji?: string }) {
    dispatch({ t: 'editList', id, ...patch })
  },

  deleteList(id: string) {
    dispatch({ t: 'dropList', id })
  },

  setSeen(m: MovieLike, on: boolean) {
    dispatch({ t: 'seen', movie: snap(m), on })
  },

  rate(m: { id: number; source: SourceId }, who: Who, hearts: number) {
    dispatch({ t: 'rate', key: keyOf(m), who, hearts })
  },

  setNames(names: Partial<Record<Who, string>>) {
    const clean: Partial<Record<Who, string>> = {}
    for (const w of PEOPLE) {
      const n = names[w]?.trim()
      if (n && n !== state.doc.names[w]) clean[w] = n.slice(0, 24)
    }
    if (Object.keys(clean).length) dispatch({ t: 'names', names: clean })
  },

  /** Votos do Modo Match (alimentam o algoritmo do casal). */
  react(who: Who, items: { id: number; source: SourceId; v: ReactionValue }[]) {
    if (items.length) dispatch({ t: 'react', who, items: items.slice(0, 80) })
  },

  mergeDoc(doc: CoupleDoc) {
    dispatch({ t: 'merge', doc })
  },

  clear() {
    dispatch({ t: 'clear' })
  },

  setMe(who: Who | null) {
    loadOnce()
    write(KEYS.me, who)
    setState({ me: who })
  },

  /** Cria a sala com as listas deste aparelho. Devolve o código. */
  async createRoom(me: Who): Promise<string> {
    loadOnce()
    couple.setMe(me)
    const { ok, body } = await postJson<{ codigo: string; v: number; doc: unknown }>('/api/sala', { doc: state.doc, who: me })
    if (!ok) throw new Error(body.error ?? 'Não deu para criar a sala.')
    stopSync()
    state = { ...state, room: { code: body.codigo, v: 0 } }
    write(KEYS.room, state.room)
    acceptServer(body.v, body.doc)
    lastInteraction = Date.now()
    schedulePoll()
    return body.codigo
  },

  /** Entra numa sala existente, juntando as listas deste aparelho às da sala. */
  async joinRoom(rawCode: string, me: Who): Promise<void> {
    loadOnce()
    const code = normalizeRoomCode(rawCode)
    if (!isRoomCode(code)) throw new Error('Esse código não parece certo. Confiram as 12 letras e números.')
    const local = state.doc
    const hasLocal = local.lists.some((l) => l.items.length) || local.seen.length > 0
    const ops: Op[] = [...(hasLocal ? [{ t: 'merge', doc: local, by: me } as Op] : []), { t: 'join', who: me, by: me }]
    const { ok, status, body } = await postJson<{ v: number; doc: unknown }>(`/api/sala/${code}`, { ops })
    if (!ok) {
      throw new Error(status === 404 ? 'Não achamos essa sala. Confiram o código (ou peçam um link novo).' : (body.error ?? 'Não deu para entrar na sala.'))
    }
    couple.setMe(me)
    stopSync()
    state = { ...state, room: { code, v: 0 } }
    write(KEYS.room, state.room)
    acceptServer(body.v, body.doc)
    lastInteraction = Date.now()
    schedulePoll()
  },

  /** Sai da sala neste aparelho (as listas continuam salvas aqui). */
  disconnect() {
    stopSync()
    write(KEYS.room, null)
    setState({ room: null, status: 'local', error: null, pending: 0 })
  },

  /** Apaga a sala do servidor (os dois celulares ficam com a cópia local). */
  async deleteRoom() {
    const room = state.room
    if (!room) return
    const { ok, body } = await postJson(`/api/sala/${room.code}`, {}, 'DELETE')
    if (!ok) throw new Error(body.error ?? 'Não deu para apagar a sala.')
    roomGone('Sala apagada do servidor. As listas continuam neste celular.')
  },

  /** Força uma conferência agora (botão "atualizar"). */
  syncNow() {
    lastInteraction = Date.now()
    if (pending.length) scheduleFlush(0)
    schedulePoll(0)
  },

  clearError() {
    setState({ error: null })
  },

  onToast(listener: (t: Toast) => void) {
    toastListeners.add(listener)
    return () => {
      toastListeners.delete(listener)
    }
  },
}

/* ------------------------------------ Hooks ------------------------------------ */

export function useCoupleState(): CoupleState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/** Nomes do casal (sincronizados quando há sala). */
export function useCouple() {
  const { doc } = useCoupleState()
  return { names: doc.names, update: couple.setNames }
}

export interface WantState {
  item?: ListItem
  inList: boolean
  /** Este aparelho quer (sem "quem sou eu": está na lista). */
  mine: boolean
  /** O outro quer. */
  partner: boolean
  both: boolean
}

export function wantStateOf(doc: CoupleDoc, me: Who | null, m: { id: number; source: SourceId }): WantState {
  const item = findWish(doc, m)
  const wants = item?.wants ?? []
  const mine = me ? wants.includes(me) : Boolean(item)
  const partner = me ? wants.includes(otherOf(me)) : false
  return { item, inList: Boolean(item), mine, partner, both: wants.length === 2 }
}

export function seenItemOf(doc: CoupleDoc, m: { id: number; source: SourceId }): SeenItem | undefined {
  const key = keyOf(m)
  return doc.seen.find((s) => keyOf(s) === key)
}

/** Atalhos usados pelos cards e pela página do filme. */
export function useLists() {
  const s = useCoupleState()
  const { doc, me } = s
  return {
    ...s,
    lists: doc.lists,
    wishlist: doc.lists.find((l) => l.id === WISHLIST_ID)?.items ?? [],
    seen: doc.seen,
    wantState: (m: { id: number; source: SourceId }) => wantStateOf(doc, me, m),
    isSeen: (m: { id: number; source: SourceId }) => Boolean(seenItemOf(doc, m)),
    seenItem: (m: { id: number; source: SourceId }) => seenItemOf(doc, m),
    listsWith: (m: { id: number; source: SourceId }) => doc.lists.filter((l) => l.items.some((i) => keyOf(i) === keyOf(m))).map((l) => l.id),
  }
}

/* ---------------------------------- Derivados ---------------------------------- */

/** IDs já vistos da fonte atual (para esconder das recomendações). */
export function seenIds(doc: CoupleDoc, source: SourceId): number[] {
  return doc.seen.filter((m) => m.source === source).map((m) => m.id)
}

/** Todos os filmes já guardados (listas + vistos) da fonte atual. */
export function savedIds(doc: CoupleDoc, source: SourceId): number[] {
  const ids = new Set<number>()
  for (const l of doc.lists) for (const i of l.items) if (i.source === source) ids.add(i.id)
  for (const s of doc.seen) if (s.source === source) ids.add(s.id)
  return [...ids]
}

export interface Signal {
  id: number
  /** -1 (detestou) … 1 (amou) */
  w: number
}

/** Peso de cada nota em corações para o algoritmo. */
export const HEART_WEIGHT: Record<number, number> = { 5: 1, 4: 0.7, 3: 0.2, 2: -0.5, 1: -0.9 }

/**
 * O que cada um já mostrou que gosta (ou não), para o algoritmo do casal.
 * Prioridade: nota em "já vimos" > "quero ver" > votos do Match.
 */
export function tasteSignals(doc: CoupleDoc, source: SourceId, max = 40): Record<Who, Signal[]> {
  const out = { a: new Map<number, { w: number; at: number; rank: number }>(), b: new Map<number, { w: number; at: number; rank: number }>() }
  const put = (who: Who, id: number, w: number, at: number, rank: number) => {
    const prev = out[who].get(id)
    if (!prev || rank > prev.rank || (rank === prev.rank && Math.abs(w) > Math.abs(prev.w))) out[who].set(id, { w, at, rank })
  }
  for (const who of PEOPLE) {
    for (const r of doc.reactions[who]) if (r.source === source) put(who, r.id, r.v === 2 ? 0.45 : r.v === 1 ? 0.3 : -0.35, r.at, 1)
  }
  for (const l of doc.lists) {
    for (const i of l.items) {
      if (i.source !== source) continue
      if (i.wants.length) for (const who of i.wants) put(who, i.id, 0.4, i.addedAt, 2)
      else for (const who of PEOPLE) put(who, i.id, 0.25, i.addedAt, 2)
    }
  }
  for (const s of doc.seen) {
    if (s.source !== source) continue
    for (const who of PEOPLE) {
      const h = s.ratings[who]
      if (h) put(who, s.id, HEART_WEIGHT[h] ?? 0, s.seenAt, 3)
    }
  }
  const sorted = (m: Map<number, { w: number; at: number; rank: number }>) =>
    [...m.entries()]
      .sort((x, y) => y[1].rank - x[1].rank || Math.abs(y[1].w) - Math.abs(x[1].w) || y[1].at - x[1].at)
      .slice(0, max)
      .map(([id, { w }]) => ({ id, w: Math.round(w * 100) / 100 }))
  return { a: sorted(out.a), b: sorted(out.b) }
}

export function encodeSignals(list: Signal[]): string {
  return list.map((s) => `${s.id}:${s.w}`).join(',')
}

/* --------------------------- Lista por link (sem sala) --------------------------- */

type Packed = [id: number, title: string, year: number | null, poster: string | null, genres: number[], rating: number, extra?: number[]]

const pack = (m: MovieSnap, extra?: number[]): Packed => {
  const p: Packed = [m.id, m.title, m.year, m.posterPath, m.genreIds, Math.round(m.rating * 10) / 10]
  if (extra?.some(Boolean)) p.push(extra)
  return p
}

function toBase64Url(text: string): string {
  let bin = ''
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(code: string): string {
  const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

/** Link com "Queremos ver" + "Já vimos" (para quando a sala ao vivo não está disponível). */
export function encodeShare(doc: CoupleDoc, source: SourceId): string {
  const wish = doc.lists.find((l) => l.id === WISHLIST_ID)?.items.filter((i) => i.source === source) ?? []
  const seen = doc.seen.filter((s) => s.source === source)
  return toBase64Url(
    JSON.stringify({
      v: 2,
      src: source,
      w: wish.map((i) => pack(i, [i.wants.includes('a') ? 1 : 0, i.wants.includes('b') ? 1 : 0])),
      s: seen.map((s) => pack(s, [s.ratings.a ?? 0, s.ratings.b ?? 0])),
    }),
  )
}

/** Lê um link de lista (formato novo ou o antigo, com nota do casal). */
export function decodeShare(code: string): { source: SourceId; doc: CoupleDoc; want: number; seen: number } | null {
  try {
    const data = JSON.parse(fromBase64Url(code)) as { v: number; src: SourceId; w: Packed[]; s: Packed[] }
    if ((data.v !== 1 && data.v !== 2) || !Array.isArray(data.w) || !Array.isArray(data.s)) return null
    const now = Date.now()
    const movie = (p: Packed) => ({ id: p[0], source: data.src, title: p[1], year: p[2], posterPath: p[3], genreIds: p[4], rating: p[5] })
    const raw = {
      lists: [
        {
          id: WISHLIST_ID,
          items: data.w.map((p, i) => {
            const flags = data.v === 2 ? (p[6] ?? []) : []
            return { ...movie(p), addedAt: now - i, wants: [flags[0] ? 'a' : null, flags[1] ? 'b' : null].filter(Boolean) }
          }),
        },
      ],
      seen: data.s.map((p, i) => {
        // v1: o 7º campo era a nota do casal (número); v2: [nota de a, nota de b].
        const r = data.v === 2 ? (p[6] ?? []) : [p[6] as unknown as number, p[6] as unknown as number]
        return { ...movie(p), seenAt: now - i, ratings: { a: r[0] || undefined, b: r[1] || undefined } }
      }),
    }
    const doc = sanitizeDoc(raw, now)
    return { source: data.src, doc, want: doc.lists[0].items.length, seen: doc.seen.length }
  } catch {
    return null
  }
}

/** Apaga tudo deste aparelho (sai da sala, mas não apaga a sala do servidor). */
export function clearCoupleData() {
  for (const key of Object.values(KEYS)) write(key, null)
}
