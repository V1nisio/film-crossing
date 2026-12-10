import { KEYWORD_PT } from './keywords-pt'
import { normalizeText } from '@/lib/utils'

/**
 * Regras sobre tags (keywords) usadas pelo algoritmo e pela interface.
 *
 * - JUNK: tags inúteis ("tem cena pós-créditos") — ignoradas.
 * - GENERIC: tags comuns demais ("amor", "nova york") — contam pouco.
 * - STYLE: tags de estilo/tom ("humor ácido", "narrativa não linear") —
 *   contam como "estilo" e têm peso extra no cruzamento.
 *
 * As listas aceitam o nome original (inglês, TMDB) e o traduzido (PT-BR).
 */

const JUNK_EN = [
  'duringcreditsstinger',
  'aftercreditsstinger',
  'woman director',
  '3d',
  'imax',
  'sequel',
  'prequel',
  'remake',
  'live action remake',
  'reboot',
  'spin off',
  'dubbed',
  'short film',
  'anthology',
  'first part',
  'part of a trilogy',
  'aftercredits stinger',
  'post-credits scene',
  'no opening credits',
  'title spoken by character',
  'directorial debut',
  'feature film debut',
  'loosely based on',
  'independent film',
]

const GENERIC_EN = [
  'love',
  'romance',
  'friendship',
  'family',
  'relationship',
  'based on novel or book',
  'based on true story',
  'biography',
  'new york city',
  'los angeles, california',
  'london, england',
  'paris, france',
  'murder',
  'death',
  'marriage',
  'husband wife relationship',
  'father son relationship',
  'mother daughter relationship',
  'father daughter relationship',
  'mother son relationship',
  'brother sister relationship',
  'teenager',
  'high school',
  'small town',
  'police',
  'violence',
  'female protagonist',
  'woman',
  'usa',
  'united states',
  'romantic',
  'dramatic',
  'hopeful',
  'cheerful',
  'amused',
  'admiring',
  'excited',
  'intense',
  'earnest',
  'sincere',
]

const STYLE_EN = [
  'nonlinear timeline',
  'dark comedy',
  'black comedy',
  'satire',
  'surrealism',
  'surreal',
  'absurd',
  'absurdism',
  'magic realism',
  'magical realism',
  'black and white',
  'mockumentary',
  'found footage',
  'neo-noir',
  'film noir',
  'musical',
  'anime',
  'stop motion',
  'hand drawn animation',
  'experimental',
  'feel-good',
  'plot twist',
  'twist ending',
  'bittersweet',
  'nostalgic',
  'philosophy',
  'existentialism',
  'fairy tale',
  'romantic comedy',
  'screwball comedy',
  'slapstick comedy',
  'parody',
  'breaking the fourth wall',
  'coming of age',
  'road movie',
  'road trip',
  'heist',
  'whodunit',
  'period drama',
  'psychological thriller',
  'slow burn',
  'dystopia',
  'cyberpunk',
  'melodrama',
  'tragicomedy',
  'witty',
  'whimsical',
  'quirky',
  'melancholy',
  'tragic',
  'sentimental',
  'comforting',
  'lighthearted',
  'inspirational',
  'suspenseful',
  'mysterious',
  'dark',
  'playful',
  'thoughtful',
  'provocative',
  'introspective',
  'enchanting',
  'awestruck',
  'vibrant',
  'tense',
  'cult film',
  'social commentary',
]

/** Tags de estilo próprias da demo (já em português). */
const STYLE_PT_EXTRA = [
  'visual deslumbrante',
  'filme contemplativo',
  'tensão crescente',
  'diálogos afiados',
  'crítica social',
  'humor nonsense',
  'agridoce',
  'reviravolta',
]

function withTranslations(list: string[]): Set<string> {
  const set = new Set<string>()
  for (const en of list) {
    set.add(normalizeText(en))
    const pt = KEYWORD_PT[en]
    if (pt) set.add(normalizeText(pt))
  }
  return set
}

const JUNK = withTranslations(JUNK_EN)
const GENERIC = withTranslations(GENERIC_EN)
const STYLE = withTranslations(STYLE_EN)
for (const pt of STYLE_PT_EXTRA) STYLE.add(normalizeText(pt))

/** Traduz uma keyword do TMDB (inglês) para PT-BR, se houver tradução. */
export function translateKeyword(name: string): string {
  return KEYWORD_PT[name.toLowerCase()] ?? name
}

export function isJunkTag(name: string): boolean {
  return JUNK.has(normalizeText(name))
}

export function isStyleTag(name: string): boolean {
  return STYLE.has(normalizeText(name))
}

/**
 * Peso de uma tag para o algoritmo:
 * 0 = ignorar · 0,4 = genérica · 1 = normal · 1,3 = estilo/tom.
 */
export function tagWeight(name: string): number {
  const key = normalizeText(name)
  if (JUNK.has(key)) return 0
  if (STYLE.has(key)) return GENERIC.has(key) ? 0.6 : 1.3
  if (GENERIC.has(key)) return 0.4
  return 1
}
