import { GENRES, genreName } from '@/data/genres'
import type { DnaChip, MovieDetails, Reason, ReasonKind, ReasonSide } from '@/lib/types'
import { regionName } from '@/lib/utils'
import type { Features } from './features'

/**
 * EXPLICAÇÕES: transforma números em motivos que dá pra ler
 * ("Tem o romance de Questão de Tempo e o tema “viagem no tempo” de Interestelar").
 */

const MAX_REASONS = 7
const KIND_PRIORITY: Record<ReasonKind, number> = {
  style: 0,
  tag: 1,
  people: 2,
  genre: 3,
  signal: 4,
  origin: 5,
  era: 6,
  quality: 7,
  filter: 8,
}

interface RankedReason extends Reason {
  weight: number
}

const TITLE_CONNECTORS = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'em', 'no', 'na', 'com', 'para', 'pra', 'sem', 'ao', 'à'])

/**
 * Título curto para frases e chips: "Mad Max: Estrada da Fúria" → "Mad Max",
 * "Brilho Eterno de uma Mente sem Lembranças" → "Brilho Eterno".
 */
export function shortTitle(title: string): string {
  const t = title.split(/[:–—]/)[0].trim()
  if (t.length <= 24) return t
  const words = t.split(/\s+/)
  for (let i = 2; i < words.length; i++) {
    if (TITLE_CONNECTORS.has(words[i].toLowerCase())) {
      const head = words.slice(0, i).join(' ')
      if (head.length >= 8) return head
      break
    }
  }
  if (t.length <= 30) return t
  let out = ''
  for (const w of words) {
    if (`${out} ${w}`.trim().length > 24) break
    out = `${out} ${w}`.trim()
  }
  return `${out}…`
}

function decadeLabel(year: number): string {
  const d = Math.floor(year / 10) * 10
  return d >= 2000 ? `Anos ${d}` : `Anos ${String(d).slice(2)}`
}

/** Em quais referências a característica aparece → lado do motivo. */
function sideOf(has: boolean[]): ReasonSide | null {
  const idx = has.flatMap((h, i) => (h ? [i] : []))
  if (!idx.length) return null
  if (has.length > 1 && idx.length === has.length) return 'all'
  return idx[0]
}

export function buildReasons(
  c: Features,
  refs: Features[],
  refDetails: MovieDetails[],
  signals: Set<string>,
): Reason[] {
  const list: RankedReason[] = []
  const push = (r: RankedReason) => {
    if (!list.some((x) => x.kind === r.kind && x.label === r.label)) list.push(r)
  }

  for (const [id, w] of c.style) {
    const side = sideOf(refs.map((r) => r.style.has(id) || r.tags.has(id)))
    if (side !== null) push({ kind: 'style', label: c.tagNames.get(id) ?? id, side, weight: w })
  }
  for (const [id, w] of c.tags) {
    const side = sideOf(refs.map((r) => r.tags.has(id) || r.style.has(id)))
    if (side !== null) push({ kind: 'tag', label: c.tagNames.get(id) ?? id, side, weight: w })
  }
  for (const g of c.genres) {
    const side = sideOf(refs.map((r) => r.genres.has(g)))
    if (side !== null) push({ kind: 'genre', label: genreName(g), side, weight: 1 })
  }

  refs.forEach((r, i) => {
    for (const [pid, name] of c.directors) {
      if (r.directors.has(pid)) push({ kind: 'people', label: `Direção de ${name}`, side: i, weight: 2 })
    }
    if (!c.directors.size && signals.has(`dir:${r.id}`)) {
      const name = refDetails[i]?.directors[0]?.name
      push({ kind: 'people', label: name ? `Direção de ${name}` : 'Mesmo diretor', side: i, weight: 2 })
    }
    if (c.collectionId !== null && c.collectionId === r.collectionId) {
      push({ kind: 'people', label: 'Mesma franquia', side: i, weight: 1.5 })
    }
    if (signals.has(`rec:${r.id}`)) {
      push({ kind: 'signal', label: `Fãs de ${shortTitle(refDetails[i]?.title ?? '')} curtem`, side: i, weight: 1 })
    }
  })

  for (const code of c.countries) {
    if (code === 'US') continue
    const side = sideOf(refs.map((r) => r.countries.has(code)))
    if (side !== null) push({ kind: 'origin', label: regionName(code), side, weight: 1 })
  }

  if (c.year) {
    const side = sideOf(refs.map((r) => Boolean(r.year && Math.abs(r.year - c.year!) <= 3)))
    if (side !== null) push({ kind: 'era', label: decadeLabel(c.year), side, weight: 0.5 })
  }

  const byPriority = (a: RankedReason, b: RankedReason) =>
    KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] || b.weight - a.weight

  // Primeiro o que é comum a todos; depois alterna entre os lados (A, B, A, B...).
  const shared = list.filter((r) => r.side === 'all').sort(byPriority).slice(0, 3)
  const queues = refs.map((_, i) => list.filter((r) => r.side === i).sort(byPriority))
  const out: RankedReason[] = [...shared]
  let added = true
  while (out.length < MAX_REASONS && added) {
    added = false
    for (const q of queues) {
      const next = q.shift()
      if (next && out.length < MAX_REASONS) {
        out.push(next)
        added = true
      }
    }
  }
  return out.map((r) => ({ kind: r.kind, label: r.label, side: r.side }))
}

const SUMMARY_KINDS: ReasonKind[] = ['style', 'tag', 'people', 'genre', 'era']

function phrase(r: Reason): string {
  switch (r.kind) {
    case 'genre':
      return GENRES.find((g) => g.name === r.label)?.phrase ?? `o ${r.label.toLowerCase()}`
    case 'tag':
      return `o tema “${r.label}”`
    case 'style':
      return `o estilo “${r.label}”`
    case 'people':
      return r.label.startsWith('Direção') ? `a direção de ${r.label.replace(/^Direção de /, '')}` : 'a mesma franquia'
    case 'era':
      return `a vibe dos ${r.label.toLowerCase()}`
    default:
      return r.label.toLowerCase()
  }
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function buildSummary(reasons: Reason[], refDetails: MovieDetails[]): string {
  return summaryText(reasons, refDetails).replace(/…\./g, '…')
}

function summaryText(reasons: Reason[], refDetails: MovieDetails[]): string {
  const usable = reasons.filter((r) => SUMMARY_KINDS.includes(r.kind))
  const titles = refDetails.map((r) => shortTitle(r.title))

  if (refDetails.length === 1) {
    const [r1, r2] = usable
    if (r1 && r2) return `Tem ${phrase(r1)} e ${phrase(r2)}, como ${titles[0]}.`
    if (r1) return `Tem ${phrase(r1)}, como ${titles[0]}.`
    if (reasons.some((r) => r.kind === 'signal')) return `Quem gosta de ${titles[0]} costuma gostar deste.`
    return `Uma alternativa no clima de ${titles[0]}.`
  }

  if (refDetails.length === 2) {
    const best = (side: ReasonSide) => usable.find((r) => r.side === side)
    const a = best(0)
    const b = best(1)
    const s = best('all')
    const [A, B] = titles
    if (a && b) return `Tem ${phrase(a)} de ${A} e ${phrase(b)} de ${B}.`
    if (s && (a || b)) return `Une ${phrase(s)} dos dois com ${phrase((a ?? b)!)} de ${a ? A : B}.`
    if (s) return `Tem ${phrase(s)} que ${A} e ${B} compartilham.`
    if (a) return `Puxa mais pro lado de ${A}: ${phrase(a)}.`
    if (b) return `Puxa mais pro lado de ${B}: ${phrase(b)}.`
    return `Um meio-termo entre ${A} e ${B}.`
  }

  const parts = usable.slice(0, 3).map(phrase)
  return parts.length ? capitalize(`mistura ${parts.join(', ')}.`) : 'Um pouco de cada um de vocês.'
}

/** DNA do cruzamento: o que todos têm em comum e o que cada filme traz sozinho. */
export function buildDna(refs: Features[]): { shared: DnaChip[]; perRef: DnaChip[][] } {
  type Chip = DnaChip & { key: string; w: number }
  const chipsOf = (f: Features): Chip[] => {
    const chips: Chip[] = []
    for (const g of f.genres) chips.push({ key: `g${g}`, label: genreName(g), kind: 'genre', w: 2.5 })
    for (const [id, w] of f.style) chips.push({ key: `t${id}`, label: f.tagNames.get(id) ?? id, kind: 'style', w: 1.5 + w })
    for (const [id, w] of f.tags) chips.push({ key: `t${id}`, label: f.tagNames.get(id) ?? id, kind: 'tag', w })
    return chips
  }
  const strip = ({ label, kind }: Chip): DnaChip => ({ label, kind })
  const all = refs.map(chipsOf)
  const keySets = all.map((l) => new Set(l.map((c) => c.key)))
  const shared = refs.length > 1 ? all[0].filter((c) => keySets.every((s) => s.has(c.key))) : []
  const sharedKeys = new Set(shared.map((c) => c.key))
  return {
    shared: shared.sort((a, b) => b.w - a.w).slice(0, 8).map(strip),
    perRef: all.map((l) =>
      l
        .filter((c) => !sharedKeys.has(c.key))
        .sort((a, b) => b.w - a.w)
        .slice(0, 8)
        .map(strip),
    ),
  }
}

/** Nome de "ship" do casal de filmes, tipo #InterTempo. */
export function shipName(a: string, b: string): string {
  const clean = (s: string) =>
    s
      .split(/[:–—-]/)[0]
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .trim()
  const words = (s: string) => clean(s).split(/\s+/).filter(Boolean)
  const wa = words(a).find((w) => w.length >= 3) ?? words(a)[0] ?? 'Filme'
  const bWords = words(b)
  const wb = [...bWords].reverse().find((w) => w.length >= 3) ?? bWords[bWords.length - 1] ?? 'Amor'
  const partA = wa.slice(0, Math.max(3, Math.min(5, Math.ceil(wa.length * 0.6))))
  const partB = wb.length <= 6 ? wb : wb.slice(Math.floor(wb.length * 0.45))
  return capitalize(partA.toLowerCase()) + capitalize(partB.toLowerCase())
}
