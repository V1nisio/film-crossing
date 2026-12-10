import type { SourceId } from '@/lib/types'
import { clamp, normalizeText } from '@/lib/utils'
import {
  PEOPLE,
  WISHLIST_ID,
  type CoupleDoc,
  type ListItem,
  type MovieSnap,
  type Op,
  type Playlist,
  type Reaction,
  type ReactionValue,
  type SeenItem,
  type Who,
} from './types'

/**
 * Operações sobre os dados do casal. Funções PURAS, usadas igualzinho no
 * navegador (resposta instantânea na tela) e no servidor (versão oficial da sala).
 */

export const LIMITS = {
  lists: 30,
  itemsPerList: 500,
  seen: 3000,
  reactions: 400,
  activity: 40,
  personName: 24,
  listName: 40,
  title: 200,
  opsPerRequest: 60,
  reactItems: 80,
}

export const DEFAULT_NAMES: Record<Who, string> = { a: 'Evinha', b: 'Vini' }

export const WISHLIST_NAME = 'Queremos ver'
export const WISHLIST_EMOJI = '💌'

export const keyOf = (m: { id: number; source: SourceId }): string => `${m.source}:${m.id}`

export function emptyDoc(names: Record<Who, string> = DEFAULT_NAMES, now = Date.now()): CoupleDoc {
  return {
    schema: 2,
    names: { ...names },
    lists: [{ id: WISHLIST_ID, name: WISHLIST_NAME, emoji: WISHLIST_EMOJI, createdAt: now, items: [] }],
    seen: [],
    reactions: { a: [], b: [] },
    joined: {},
    activity: [],
    updatedAt: now,
  }
}

/** Retrato enxuto de um filme (aceita Movie, CardMovie, itens das listas...). */
export function snap(m: MovieSnap): MovieSnap {
  return {
    id: m.id,
    source: m.source,
    title: m.title,
    year: m.year ?? null,
    posterPath: m.posterPath ?? null,
    genreIds: (m.genreIds ?? []).slice(0, 8),
    rating: m.rating ?? 0,
  }
}

const uniqWho = (list: Who[]): Who[] => PEOPLE.filter((w) => list.includes(w))

/** Quantos filmes (sem repetir) há nas listas e em "já vimos". */
export function countMovies(doc: CoupleDoc): number {
  const keys = new Set<string>()
  for (const l of doc.lists) for (const i of l.items) keys.add(keyOf(i))
  for (const s of doc.seen) keys.add(keyOf(s))
  return keys.size
}

/* ------------------------------------------------------------------------- */
/*                               Aplicar operação                             */
/* ------------------------------------------------------------------------- */

export function applyOp(doc: CoupleDoc, op: Op, now = Date.now()): CoupleDoc {
  const d = structuredClone(doc)
  const nameOf = (w: Who) => d.names[w]
  const actor = op.by ? nameOf(op.by) : null
  const label = (l: Playlist) => `${l.emoji} ${l.name}`
  const log = (text: string, who: Who | undefined = op.by) => {
    d.activity.unshift({ id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, at: now, who, text })
    if (d.activity.length > LIMITS.activity) d.activity.length = LIMITS.activity
  }
  const findList = (id: string) => d.lists.find((l) => l.id === id)
  const findItem = (l: Playlist, key: string) => l.items.find((i) => keyOf(i) === key)

  switch (op.t) {
    case 'add': {
      const list = findList(op.list)
      if (!list) break
      const key = keyOf(op.movie)
      const wants = uniqWho(op.wants ?? (op.by ? [op.by] : []))
      const existing = findItem(list, key)
      if (existing) {
        const before = existing.wants.length
        existing.wants = uniqWho([...existing.wants, ...wants])
        if (existing.wants.length > before && op.by) log(`${nameOf(op.by)} também quer ver “${existing.title}” 💞`)
        break
      }
      if (list.items.length >= LIMITS.itemsPerList) break
      list.items.unshift({ ...snap(op.movie), addedAt: now, addedBy: op.by, wants })
      log(actor ? `${actor} adicionou “${op.movie.title}” em ${label(list)}` : `“${op.movie.title}” entrou em ${label(list)}`)
      break
    }

    case 'remove': {
      const list = findList(op.list)
      const item = list && findItem(list, op.key)
      if (!list || !item) break
      list.items = list.items.filter((i) => i !== item)
      log(actor ? `${actor} tirou “${item.title}” de ${label(list)}` : `“${item.title}” saiu de ${label(list)}`)
      break
    }

    case 'want': {
      const list = findList(op.list)
      const item = list && findItem(list, op.key)
      if (!list || !item) break
      const has = item.wants.includes(op.who)
      if (op.on && !has) {
        const partnerWanted = item.wants.length > 0
        item.wants = uniqWho([...item.wants, op.who])
        log(partnerWanted ? `${nameOf(op.who)} também quer ver “${item.title}” 💞` : `${nameOf(op.who)} quer ver “${item.title}”`, op.by ?? op.who)
      } else if (!op.on && has) {
        item.wants = item.wants.filter((w) => w !== op.who)
      }
      break
    }

    case 'newList': {
      if (findList(op.id) || d.lists.length >= LIMITS.lists) break
      const list: Playlist = { id: op.id, name: op.name, emoji: op.emoji, createdAt: now, createdBy: op.by, items: [] }
      d.lists.push(list)
      log(actor ? `${actor} criou a lista ${label(list)}` : `Nova lista: ${label(list)}`)
      break
    }

    case 'editList': {
      const list = findList(op.id)
      if (!list) break
      if (op.name) list.name = op.name
      if (op.emoji) list.emoji = op.emoji
      log(`Lista renomeada: ${label(list)}`)
      break
    }

    case 'dropList': {
      const list = findList(op.id)
      if (!list || list.id === WISHLIST_ID) break
      d.lists = d.lists.filter((l) => l !== list)
      log(actor ? `${actor} apagou a lista ${label(list)}` : `Lista apagada: ${label(list)}`)
      break
    }

    case 'seen': {
      const key = keyOf(op.movie)
      const existing = d.seen.find((s) => keyOf(s) === key)
      if (op.on) {
        // Saiu da fila: some de "Queremos ver" (as outras listas guardam, com o selo "vimos").
        const wish = findList(WISHLIST_ID)
        if (wish) wish.items = wish.items.filter((i) => keyOf(i) !== key)
        if (existing || d.seen.length >= LIMITS.seen) break
        d.seen.unshift({ ...snap(op.movie), seenAt: now, ratings: {} })
        log(actor ? `${actor} marcou “${op.movie.title}” como visto 🍿` : `“${op.movie.title}” foi para Já vimos 🍿`)
      } else if (existing) {
        d.seen = d.seen.filter((s) => s !== existing)
      }
      break
    }

    case 'rate': {
      const item = d.seen.find((s) => keyOf(s) === op.key)
      if (!item) break
      const hearts = Math.round(clamp(op.hearts, 0, 5))
      if (hearts) {
        item.ratings[op.who] = hearts
        log(`${nameOf(op.who)} deu ${hearts} ${hearts === 1 ? 'coração' : 'corações'} para “${item.title}”`, op.by ?? op.who)
      } else {
        delete item.ratings[op.who]
      }
      break
    }

    case 'names': {
      const before = `${d.names.a}|${d.names.b}`
      for (const w of PEOPLE) {
        const n = op.names[w]
        if (n !== undefined) d.names[w] = n
      }
      if (`${d.names.a}|${d.names.b}` !== before) log(`Agora vocês são ${d.names.a} e ${d.names.b} 💕`)
      break
    }

    case 'react': {
      const list = d.reactions[op.who]
      const incoming = new Map(op.items.map((r) => [keyOf(r), r]))
      const kept = list.filter((r) => !incoming.has(keyOf(r)))
      const fresh: Reaction[] = [...incoming.values()].map((r) => ({ id: r.id, source: r.source, v: r.v, at: now }))
      d.reactions[op.who] = [...fresh, ...kept].slice(0, LIMITS.reactions)
      if (fresh.length) log(`${nameOf(op.who)} votou em ${fresh.length} ${fresh.length === 1 ? 'filme' : 'filmes'} no Match`, op.by ?? op.who)
      break
    }

    case 'join': {
      const first = !d.joined[op.who]
      d.joined[op.who] = now
      if (first) log(`${nameOf(op.who)} entrou na sala 💞`, op.by ?? op.who)
      break
    }

    case 'merge': {
      const added = mergeInto(d, op.doc)
      if (added) {
        log(
          actor
            ? `${actor} juntou ${added} ${added === 1 ? 'filme que estava' : 'filmes que estavam'} só no celular`
            : `${added} ${added === 1 ? 'filme entrou' : 'filmes entraram'} de outro aparelho`,
        )
      }
      break
    }

    case 'clear': {
      d.lists = [{ ...(findList(WISHLIST_ID) ?? emptyDoc(d.names, now).lists[0]), items: [] }]
      d.seen = []
      d.reactions = { a: [], b: [] }
      log(actor ? `${actor} apagou todas as listas` : 'Listas apagadas')
      break
    }
  }

  d.updatedAt = now
  return d
}

/** Junta `inc` dentro de `d` (sem duplicar). Devolve quantos filmes novos entraram. */
function mergeInto(d: CoupleDoc, inc: CoupleDoc): number {
  let added = 0
  const seenKeys = new Set(d.seen.map(keyOf))

  for (const s of inc.seen) {
    const key = keyOf(s)
    const existing = d.seen.find((x) => keyOf(x) === key)
    if (existing) {
      for (const w of PEOPLE) if (!existing.ratings[w] && s.ratings[w]) existing.ratings[w] = s.ratings[w]
      continue
    }
    if (d.seen.length >= LIMITS.seen) break
    d.seen.push({ ...s, ratings: { ...s.ratings } })
    seenKeys.add(key)
    added++
  }
  d.seen.sort((x, y) => y.seenAt - x.seenAt)

  for (const il of inc.lists) {
    // Mesma lista = mesmo id ou mesmo nome (ex.: os dois criaram "Terror 🎃" antes de conectar).
    let list = d.lists.find((l) => l.id === il.id) ?? d.lists.find((l) => normalizeText(l.name) === normalizeText(il.name))
    if (!list) {
      if (d.lists.length >= LIMITS.lists) continue
      list = { ...il, items: [] }
      d.lists.push(list)
    }
    for (const item of il.items) {
      const key = keyOf(item)
      const existing = list.items.find((x) => keyOf(x) === key)
      if (existing) {
        existing.wants = uniqWho([...existing.wants, ...item.wants])
        continue
      }
      if (list.id === WISHLIST_ID && seenKeys.has(key)) continue
      if (list.items.length >= LIMITS.itemsPerList) break
      list.items.push({ ...item, wants: [...item.wants] })
      added++
    }
    list.items.sort((x, y) => y.addedAt - x.addedAt)
  }

  for (const w of PEOPLE) {
    const byKey = new Map<string, Reaction>()
    for (const r of [...d.reactions[w], ...inc.reactions[w]]) {
      const prev = byKey.get(keyOf(r))
      if (!prev || r.at > prev.at) byKey.set(keyOf(r), r)
    }
    d.reactions[w] = [...byKey.values()].sort((x, y) => y.at - x.at).slice(0, LIMITS.reactions)
  }
  return added
}

/* ------------------------------------------------------------------------- */
/*                 Validação (tudo que chega de fora passa aqui)              */
/* ------------------------------------------------------------------------- */

const isWho = (x: unknown): x is Who => x === 'a' || x === 'b'
const isSource = (x: unknown): x is SourceId => x === 'tmdb' || x === 'demo'
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const LIST_ID = /^[a-z0-9-]{1,40}$/
const KEY = /^(tmdb|demo):\d{1,9}$/

/** Texto limpo: sem caracteres de controle, espaços aparados, tamanho máximo. */
export function cleanText(x: unknown, max: number): string | null {
  if (typeof x !== 'string') return null
  const s = x.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  return s ? [...s].slice(0, max).join('') : null
}

function cleanWhoList(x: unknown): Who[] {
  return Array.isArray(x) ? uniqWho(x.filter(isWho)) : []
}

function cleanTime(x: unknown, fallback: number): number {
  return isNum(x) && x > 0 ? Math.round(x) : fallback
}

export function sanitizeSnap(x: unknown): MovieSnap | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const title = cleanText(o.title, LIMITS.title)
  if (!isNum(o.id) || !Number.isInteger(o.id) || o.id <= 0 || o.id > 999_999_999 || !title || !isSource(o.source)) return null
  const poster = typeof o.posterPath === 'string' && o.posterPath.length <= 300 && /^(\/|https:\/\/)/.test(o.posterPath) ? o.posterPath : null
  return {
    id: o.id,
    source: o.source,
    title,
    year: isNum(o.year) ? Math.round(o.year) : null,
    posterPath: poster,
    genreIds: Array.isArray(o.genreIds) ? o.genreIds.filter((g): g is number => Number.isInteger(g)).slice(0, 8) : [],
    rating: isNum(o.rating) ? clamp(o.rating, 0, 10) : 0,
  }
}

function sanitizeItem(x: unknown, now: number): ListItem | null {
  const s = sanitizeSnap(x)
  if (!s) return null
  const o = x as Record<string, unknown>
  return { ...s, addedAt: cleanTime(o.addedAt, now), addedBy: isWho(o.addedBy) ? o.addedBy : undefined, wants: cleanWhoList(o.wants) }
}

function sanitizeSeen(x: unknown, now: number): SeenItem | null {
  const s = sanitizeSnap(x)
  if (!s) return null
  const o = x as Record<string, unknown>
  const ratings: Partial<Record<Who, number>> = {}
  const r = (o.ratings ?? {}) as Record<string, unknown>
  for (const w of PEOPLE) {
    const v = r[w]
    if (isNum(v) && v >= 1 && v <= 5) ratings[w] = Math.round(v)
  }
  return { ...s, seenAt: cleanTime(o.seenAt, now), ratings }
}

function sanitizeReaction(x: unknown, now: number): Reaction | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  if (!isNum(o.id) || !Number.isInteger(o.id) || o.id <= 0 || !isSource(o.source)) return null
  if (o.v !== 2 && o.v !== 1 && o.v !== -1) return null
  return { id: o.id, source: o.source, v: o.v as ReactionValue, at: cleanTime(o.at, now) }
}

function sanitizeEmoji(x: unknown): string | null {
  return typeof x === 'string' && x.trim() && x.length <= 16 ? x.trim() : null
}

/** Monta um documento válido a partir de qualquer coisa (o que não presta é descartado). */
export function sanitizeDoc(x: unknown, now = Date.now()): CoupleDoc {
  const base = emptyDoc(DEFAULT_NAMES, now)
  if (!x || typeof x !== 'object') return base
  const o = x as Record<string, unknown>

  const names = (o.names ?? {}) as Record<string, unknown>
  for (const w of PEOPLE) base.names[w] = cleanText(names[w], LIMITS.personName) ?? base.names[w]

  const lists: Playlist[] = []
  for (const raw of Array.isArray(o.lists) ? o.lists : []) {
    if (!raw || typeof raw !== 'object' || lists.length >= LIMITS.lists) continue
    const l = raw as Record<string, unknown>
    const id = typeof l.id === 'string' && LIST_ID.test(l.id) ? l.id : null
    if (!id || lists.some((x) => x.id === id)) continue
    const items: ListItem[] = []
    const keys = new Set<string>()
    for (const it of Array.isArray(l.items) ? l.items : []) {
      const item = sanitizeItem(it, now)
      if (!item || keys.has(keyOf(item))) continue
      keys.add(keyOf(item))
      items.push(item)
      if (items.length >= LIMITS.itemsPerList) break
    }
    lists.push({
      id,
      name: cleanText(l.name, LIMITS.listName) ?? (id === WISHLIST_ID ? WISHLIST_NAME : 'Lista'),
      emoji: sanitizeEmoji(l.emoji) ?? (id === WISHLIST_ID ? WISHLIST_EMOJI : '🎬'),
      createdAt: cleanTime(l.createdAt, now),
      createdBy: isWho(l.createdBy) ? l.createdBy : undefined,
      items,
    })
  }
  const wish = lists.find((l) => l.id === WISHLIST_ID) ?? base.lists[0]
  base.lists = [wish, ...lists.filter((l) => l !== wish)]

  const seenKeys = new Set<string>()
  for (const raw of Array.isArray(o.seen) ? o.seen : []) {
    const s = sanitizeSeen(raw, now)
    if (!s || seenKeys.has(keyOf(s))) continue
    seenKeys.add(keyOf(s))
    base.seen.push(s)
    if (base.seen.length >= LIMITS.seen) break
  }

  const reactions = (o.reactions ?? {}) as Record<string, unknown>
  for (const w of PEOPLE) {
    const list = Array.isArray(reactions[w]) ? (reactions[w] as unknown[]) : []
    base.reactions[w] = list
      .map((r) => sanitizeReaction(r, now))
      .filter((r): r is Reaction => r !== null)
      .slice(0, LIMITS.reactions)
  }

  const joined = (o.joined ?? {}) as Record<string, unknown>
  for (const w of PEOPLE) if (isNum(joined[w])) base.joined[w] = joined[w] as number

  for (const raw of Array.isArray(o.activity) ? o.activity : []) {
    if (!raw || typeof raw !== 'object' || base.activity.length >= LIMITS.activity) continue
    const a = raw as Record<string, unknown>
    const text = cleanText(a.text, 240)
    if (!text || typeof a.id !== 'string') continue
    base.activity.push({ id: a.id.slice(0, 40), at: cleanTime(a.at, now), who: isWho(a.who) ? a.who : undefined, text })
  }

  base.updatedAt = cleanTime(o.updatedAt, now)
  return base
}

/** Valida uma operação vinda do navegador. Devolve null se estiver malformada. */
export function sanitizeOp(x: unknown, now = Date.now()): Op | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const by = isWho(o.by) ? o.by : undefined
  const listId = typeof o.list === 'string' && LIST_ID.test(o.list) ? o.list : null
  const key = typeof o.key === 'string' && KEY.test(o.key) ? o.key : null

  switch (o.t) {
    case 'add': {
      const movie = sanitizeSnap(o.movie)
      if (!listId || !movie) return null
      return { t: 'add', list: listId, movie, wants: o.wants === undefined ? undefined : cleanWhoList(o.wants), by }
    }
    case 'remove':
      return listId && key ? { t: 'remove', list: listId, key, by } : null
    case 'want':
      return listId && key && isWho(o.who) && typeof o.on === 'boolean' ? { t: 'want', list: listId, key, who: o.who, on: o.on, by } : null
    case 'newList': {
      const id = typeof o.id === 'string' && LIST_ID.test(o.id) ? o.id : null
      const name = cleanText(o.name, LIMITS.listName)
      const emoji = sanitizeEmoji(o.emoji) ?? '🎬'
      return id && name && id !== WISHLIST_ID ? { t: 'newList', id, name, emoji, by } : null
    }
    case 'editList': {
      const id = typeof o.id === 'string' && LIST_ID.test(o.id) ? o.id : null
      const name = o.name === undefined ? undefined : (cleanText(o.name, LIMITS.listName) ?? undefined)
      const emoji = o.emoji === undefined ? undefined : (sanitizeEmoji(o.emoji) ?? undefined)
      return id && (name || emoji) ? { t: 'editList', id, name, emoji, by } : null
    }
    case 'dropList': {
      const id = typeof o.id === 'string' && LIST_ID.test(o.id) ? o.id : null
      return id && id !== WISHLIST_ID ? { t: 'dropList', id, by } : null
    }
    case 'seen': {
      const movie = sanitizeSnap(o.movie)
      return movie && typeof o.on === 'boolean' ? { t: 'seen', movie, on: o.on, by } : null
    }
    case 'rate':
      return key && isWho(o.who) && isNum(o.hearts) ? { t: 'rate', key, who: o.who, hearts: clamp(Math.round(o.hearts), 0, 5), by } : null
    case 'names': {
      const raw = (o.names ?? {}) as Record<string, unknown>
      const names: Partial<Record<Who, string>> = {}
      for (const w of PEOPLE) {
        const n = cleanText(raw[w], LIMITS.personName)
        if (n) names[w] = n
      }
      return Object.keys(names).length ? { t: 'names', names, by } : null
    }
    case 'react': {
      if (!isWho(o.who) || !Array.isArray(o.items)) return null
      const items = o.items
        .slice(0, LIMITS.reactItems)
        .map((r) => sanitizeReaction(r, now))
        .filter((r): r is Reaction => r !== null)
        .map(({ id, source, v }) => ({ id, source, v }))
      return items.length ? { t: 'react', who: o.who, items, by } : null
    }
    case 'join':
      return isWho(o.who) ? { t: 'join', who: o.who, by } : null
    case 'merge':
      return o.doc && typeof o.doc === 'object' ? { t: 'merge', doc: sanitizeDoc(o.doc, now), by } : null
    case 'clear':
      return { t: 'clear', by }
    default:
      return null
  }
}
