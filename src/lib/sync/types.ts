import type { SourceId } from '@/lib/types'

/**
 * Dados do casal: listas, "já vimos" com a nota de cada um e os votos do Match.
 * O mesmo documento vive no navegador (localStorage) e, quando os dois
 * celulares estão conectados, numa "sala" no servidor (veja src/lib/sync/store.ts).
 * Toda mudança é uma operação (Op) aplicada pela mesma função nos dois lados
 * (src/lib/sync/ops.ts), então os celulares nunca brigam: o servidor aplica as
 * operações na ordem em que chegam e devolve o documento atualizado.
 */

/** Quem é quem no casal: 'a' = pessoa 1, 'b' = pessoa 2. */
export type Who = 'a' | 'b'

export const PEOPLE: readonly Who[] = ['a', 'b']

export const otherOf = (who: Who): Who => (who === 'a' ? 'b' : 'a')

/** O que guardamos de cada filme (o bastante para desenhar o card sem chamar a API). */
export interface MovieSnap {
  id: number
  source: SourceId
  title: string
  year: number | null
  posterPath: string | null
  genreIds: number[]
  rating: number
}

export interface ListItem extends MovieSnap {
  addedAt: number
  addedBy?: Who
  /** Quem quer ver (cada um marca o próprio coração). */
  wants: Who[]
}

export interface Playlist {
  id: string
  name: string
  emoji: string
  createdAt: number
  createdBy?: Who
  items: ListItem[]
}

export interface SeenItem extends MovieSnap {
  seenAt: number
  /** Nota de cada um, de 1 a 5 corações. */
  ratings: Partial<Record<Who, number>>
}

/** Voto rápido do Modo Match: 2 = super quero, 1 = quero, -1 = passo. */
export type ReactionValue = 2 | 1 | -1

export interface Reaction {
  id: number
  source: SourceId
  v: ReactionValue
  at: number
}

export interface Activity {
  id: string
  at: number
  who?: Who
  text: string
}

export interface CoupleDoc {
  /** Versão do formato, para migrações futuras. */
  schema: 2
  names: Record<Who, string>
  /** A primeira é sempre "Queremos ver" (id WISHLIST_ID). */
  lists: Playlist[]
  seen: SeenItem[]
  reactions: Record<Who, Reaction[]>
  /** Quando cada um entrou na sala (só no modo conectado). */
  joined: Partial<Record<Who, number>>
  /** Últimos acontecimentos ("Vini adicionou…"), mais novos primeiro. */
  activity: Activity[]
  updatedAt: number
}

export const WISHLIST_ID = 'quero-ver'

type OpBody =
  | { t: 'add'; list: string; movie: MovieSnap; wants?: Who[] }
  | { t: 'remove'; list: string; key: string }
  | { t: 'want'; list: string; key: string; who: Who; on: boolean }
  | { t: 'newList'; id: string; name: string; emoji: string }
  | { t: 'editList'; id: string; name?: string; emoji?: string }
  | { t: 'dropList'; id: string }
  | { t: 'seen'; movie: MovieSnap; on: boolean }
  | { t: 'rate'; key: string; who: Who; hearts: number }
  | { t: 'names'; names: Partial<Record<Who, string>> }
  | { t: 'react'; who: Who; items: { id: number; source: SourceId; v: ReactionValue }[] }
  | { t: 'join'; who: Who }
  | { t: 'merge'; doc: CoupleDoc }
  | { t: 'clear' }

/** Uma mudança nos dados. `by` = quem fez (para o histórico e os avisos). */
export type Op = OpBody & { by?: Who }

export type OpType = Op['t']
