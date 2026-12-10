/**
 * Código da sala do casal: 12 letras/números sem os que se confundem
 * (0/o, 1/l/i). Dá ~59 bits de aleatoriedade — impossível de adivinhar.
 * Mostrado como "abcd-efgh-jkmn".
 */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
export const ROOM_CODE_LENGTH = 12

export function newRoomCode(): string {
  let out = ''
  while (out.length < ROOM_CODE_LENGTH) {
    for (const b of crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH * 2))) {
      // Rejeita os bytes que deixariam o sorteio torto (256 não é múltiplo de 31).
      if (b < ALPHABET.length * 8 && out.length < ROOM_CODE_LENGTH) out += ALPHABET[b % ALPHABET.length]
    }
  }
  return out
}

/** Aceita o código digitado de qualquer jeito ("ABCD efgh-jkmn"). */
export function normalizeRoomCode(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function isRoomCode(code: string): boolean {
  return code.length === ROOM_CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c))
}

export function formatRoomCode(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? code
}
