/**
 * Pesos do algoritmo heurístico. Mexa aqui (ou no "Laboratório" da tela
 * Cruzar) para mudar o que importa mais na hora de achar filmes parecidos.
 */
export interface Weights {
  /** Gêneros em comum. */
  genres: number
  /** Temas/tags em comum (viagem no tempo, luto, assalto...). */
  tags: number
  /** Estilo e tom (humor ácido, narrativa não linear, mesmo diretor, mesma franquia). */
  style: number
  /** Proximidade do ano de lançamento. */
  era: number
  /** Mesmo país de origem / idioma original. */
  origin: number
  /** Duração parecida. */
  runtime: number
  /** Quanto a nota do público pesa na ordem final (0 = nada, 1 = só a nota). */
  quality: number
  /** Multiplicador dos sinais externos ("quem viu X também viu Y" do TMDB). */
  signals: number
}

export const DEFAULT_WEIGHTS: Weights = {
  genres: 0.3,
  tags: 0.3,
  style: 0.14,
  era: 0.12,
  origin: 0.09,
  runtime: 0.05,
  quality: 0.2,
  signals: 1,
}

export const WEIGHT_INFO: { key: keyof Weights; label: string; hint: string; max: number }[] = [
  { key: 'genres', label: 'Gênero', hint: 'Gêneros em comum (romance, ficção…)', max: 1 },
  { key: 'tags', label: 'Temas', hint: 'Assuntos em comum (viagem no tempo, luto…)', max: 1 },
  { key: 'style', label: 'Estilo', hint: 'Tom e forma: humor ácido, não linear, mesmo diretor', max: 1 },
  { key: 'era', label: 'Época', hint: 'Lançados em anos próximos', max: 1 },
  { key: 'origin', label: 'Origem', hint: 'Mesmo país e idioma', max: 1 },
  { key: 'runtime', label: 'Duração', hint: 'Duração parecida', max: 1 },
  { key: 'quality', label: 'Nota do público', hint: 'Quanto a avaliação pesa na ordem final', max: 0.6 },
  { key: 'signals', label: 'Sinais do TMDB', hint: '“Quem viu X também viu Y”', max: 2 },
]

/** Lê pesos de uma string "genres:0.3,tags:0.4" (usada pela API). */
export function parseWeights(value: string | null | undefined): Partial<Weights> | undefined {
  if (!value) return undefined
  const out: Partial<Weights> = {}
  for (const pair of value.split(',')) {
    const [k, v] = pair.split(':')
    const num = Number.parseFloat(v)
    if (k in DEFAULT_WEIGHTS && Number.isFinite(num) && num >= 0 && num <= 5) {
      out[k as keyof Weights] = num
    }
  }
  return Object.keys(out).length ? out : undefined
}

export function serializeWeights(w: Partial<Weights>): string {
  return Object.entries(w)
    .filter(([k, v]) => v !== undefined && v !== DEFAULT_WEIGHTS[k as keyof Weights])
    .map(([k, v]) => `${k}:${Number(v).toFixed(2)}`)
    .join(',')
}
