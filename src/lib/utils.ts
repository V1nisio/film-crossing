/** Utilitários compartilhados (servidor e navegador). */

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}

export const TMDB_IMG = 'https://image.tmdb.org/t/p'

export type ImgSize = 'w92' | 'w154' | 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' | 'original'

/** Monta a URL de imagem do TMDB (pôster, fundo, logo, foto). */
export function img(path: string | null | undefined, size: ImgSize = 'w342'): string | null {
  if (!path) return null
  if (path.startsWith('http')) return path
  return `${TMDB_IMG}/${size}${path}`
}

export function formatRuntime(min: number | null | undefined): string {
  if (!min) return ''
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m}min`
  return m ? `${h}h ${m.toString().padStart(2, '0')}min` : `${h}h`
}

const regionNames = new Intl.DisplayNames(['pt-BR'], { type: 'region' })
const languageNames = new Intl.DisplayNames(['pt-BR'], { type: 'language' })

export function regionName(code: string): string {
  try {
    return regionNames.of(code.toUpperCase()) ?? code
  } catch {
    return code
  }
}

export function languageName(code: string): string {
  if (!code) return ''
  try {
    const name = languageNames.of(code) ?? code
    return name.charAt(0).toUpperCase() + name.slice(1)
  } catch {
    return code
  }
}

/** Bandeiras via imagem (emoji de bandeira não aparece no Windows). */
export function flagUrl(code: string, width: 20 | 40 | 80 = 40): string {
  return `https://flagcdn.com/w${width}/${code.toLowerCase()}.png`
}

/** Minúsculas e sem acentos — para buscas tolerantes. */
export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

export function slugify(s: string): string {
  return normalizeText(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function clamp(x: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, x))
}

/** Hash determinístico simples (para cores de pôsteres genéricos etc.). */
export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function truncate(s: string, max: number): string {
  if (s.length <= max) return s
  const cut = s.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return `${cut.slice(0, lastSpace > max * 0.6 ? lastSpace : max).trimEnd()}…`
}

/** Rótulo divertido para a porcentagem de compatibilidade. */
export function matchLabel(pct: number): string {
  if (pct >= 92) return 'Alma gêmea'
  if (pct >= 82) return 'Paixão à primeira vista'
  if (pct >= 70) return 'Tem química'
  if (pct >= 55) return 'Vale um date'
  if (pct >= 40) return 'Amizade colorida'
  return 'Só amigos'
}

export function formatRating(r: number): string {
  return r ? r.toFixed(1).replace('.', ',') : '–'
}

export function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.', ',')} mil`
  return String(n)
}

/** Converte similaridade bruta (0–1) em porcentagem amigável (curva sigmoide). */
export function toMatchPercent(score: number): number {
  // Curva calibrada no catálogo demo: ótimos resultados (≈0,65–0,75) → 85–93%;
  // medianos (≈0,5) → ~65%; fracos (≈0,3) → ~28%.
  const pct = 100 / (1 + Math.exp(-(score - 0.42) * 8))
  return Math.round(clamp(pct, 1, 99))
}

export function parseIntList(value: string | null | undefined): number[] {
  if (!value) return []
  return value
    .split(/[,|]/)
    .map((v) => Number.parseInt(v, 10))
    .filter((n) => Number.isFinite(n))
}

export function uniq<T>(arr: T[]): T[] {
  return Array.from(new Set(arr))
}

/** Duração legível: "320 ms" ou "2,4 s". */
export function formatMs(ms: number): string {
  return ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1).replace('.', ',')} s`
}

/** "agora", "há 5 min", "há 2 h", "ontem", "há 3 dias" ou a data. */
export function timeAgo(ts: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ts) / 1000))
  if (s < 10) return 'agora'
  if (s < 60) return `há ${s} s`
  const m = Math.round(s / 60)
  if (m < 60) return `há ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.round(h / 24)
  if (d === 1) return 'ontem'
  if (d < 7) return `há ${d} dias`
  return new Date(ts).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
}

/** Branco ou quase-preto: o que der mais contraste (WCAG) sobre a cor de fundo `hex` (#rrggbb). */
export function readableTextOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return '#ffffff'
  const n = parseInt(m[1], 16)
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  const dark = 0.00223 // luminância do vinho-950 (#0e050b)
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / (dark + 0.05) ? '#ffffff' : '#0e050b'
}
