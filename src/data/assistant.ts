import type { DiscoverFilters } from '@/lib/filters'

/** Opções do "Me ajuda a escolher" (assistente). Compartilhado entre tela e algoritmo. */

export type VibeId = 'romance' | 'rir' | 'chorar' | 'medo' | 'aventura' | 'pensar' | 'fofo' | 'surpresa'
export type TempoId = 'curto' | 'normal' | 'longo' | 'tanto-faz'
export type EpocaId = 'recente' | 'anos-2000' | 'classico' | 'tanto-faz'
export type OrigemId = 'brasil' | 'hollywood' | 'mundo' | 'tanto-faz'

export interface AssistantAnswers {
  vibe: VibeId
  tempo: TempoId
  epoca: EpocaId
  origem: OrigemId
}

export interface Option<T extends string> {
  id: T
  label: string
  emoji: string
  hint: string
  /** Texto do resumo (chips) quando o label sozinho fica ambíguo, ex.: vários "Tanto faz". */
  short?: string
}

export const VIBES: (Option<VibeId> & { filters: DiscoverFilters; genres: number[] })[] = [
  {
    id: 'romance',
    label: 'Romântico',
    emoji: '💕',
    hint: 'Clima de amor no ar',
    genres: [10749],
    filters: { genres: [10749], minVotes: 300 },
  },
  {
    id: 'rir',
    label: 'Dar risada',
    emoji: '😂',
    hint: 'Leve e engraçado',
    genres: [35],
    filters: { genres: [35], excludeGenres: [27, 10752], minVotes: 400 },
  },
  {
    id: 'chorar',
    label: 'Chorar juntinhos',
    emoji: '😭',
    hint: 'Drama de apertar o coração',
    genres: [18, 10749],
    filters: { genres: [18, 10749], genreMode: 'and', minVotes: 300 },
  },
  {
    id: 'medo',
    label: 'Frio na barriga',
    emoji: '😱',
    hint: 'Suspense ou terror',
    genres: [27, 53],
    filters: { genres: [27, 53], genreMode: 'or', minVotes: 400, minRating: 6.3 },
  },
  {
    id: 'aventura',
    label: 'Aventura',
    emoji: '🗺️',
    hint: 'Ação, fantasia e jornadas',
    genres: [12, 14, 28],
    filters: { genres: [12, 14, 28], genreMode: 'or', minVotes: 600, minRating: 6.5 },
  },
  {
    id: 'pensar',
    label: 'Pra pensar',
    emoji: '🧠',
    hint: 'Mistério e ficção que dão nó',
    genres: [878, 9648],
    filters: { genres: [878, 9648], genreMode: 'or', minVotes: 600, minRating: 7 },
  },
  {
    id: 'fofo',
    label: 'Algo fofinho',
    emoji: '🧸',
    hint: 'Animação e família',
    genres: [16, 10751],
    filters: { genres: [16, 10751], genreMode: 'or', excludeGenres: [27, 53], minVotes: 300 },
  },
  {
    id: 'surpresa',
    label: 'Surpreenda a gente',
    emoji: '🎲',
    hint: 'Qualquer coisa boa',
    genres: [],
    filters: { minRating: 7.2, minVotes: 800 },
  },
]

export const TEMPOS: (Option<TempoId> & { filters: DiscoverFilters })[] = [
  { id: 'curto', label: 'Curtinho', emoji: '⏱️', hint: 'Até 1h40', filters: { runtimeMin: 60, runtimeMax: 100 } },
  { id: 'normal', label: 'Normal', emoji: '🍿', hint: 'Até 2h10', filters: { runtimeMin: 60, runtimeMax: 130 } },
  { id: 'longo', label: 'Temos a noite toda', emoji: '🌙', hint: 'Mais de 2h', filters: { runtimeMin: 125 } },
  { id: 'tanto-faz', label: 'Tanto faz', short: 'Qualquer duração', emoji: '🤷', hint: 'Sem pressa nenhuma', filters: {} },
]

export const EPOCAS: (Option<EpocaId> & { filters: DiscoverFilters })[] = [
  { id: 'recente', label: 'Recente', emoji: '✨', hint: 'De 2015 pra cá', filters: { yearFrom: 2015 } },
  { id: 'anos-2000', label: 'Anos 2000', emoji: '📀', hint: 'Entre 2000 e 2014', filters: { yearFrom: 2000, yearTo: 2014 } },
  { id: 'classico', label: 'Clássico', emoji: '🎞️', hint: 'Antes de 2000', filters: { yearTo: 1999 } },
  { id: 'tanto-faz', label: 'Tanto faz', short: 'Qualquer época', emoji: '🤷', hint: 'Qualquer época', filters: {} },
]

export const ORIGENS: (Option<OrigemId> & { filters: DiscoverFilters })[] = [
  { id: 'brasil', label: 'Nacional', emoji: '💚', hint: 'Cinema brasileiro', filters: { countries: ['BR'] } },
  { id: 'hollywood', label: 'Hollywood', emoji: '🎬', hint: 'Filmes americanos', filters: { countries: ['US'] } },
  { id: 'mundo', label: 'Do mundo', emoji: '🌍', hint: 'Coreia, França, Japão…', filters: {} },
  { id: 'tanto-faz', label: 'Tanto faz', short: 'De qualquer lugar', emoji: '🤷', hint: 'De qualquer lugar', filters: {} },
]

/** Países sorteados quando a resposta é "do mundo". */
export const WORLD_COUNTRIES = ['KR', 'FR', 'JP', 'IT', 'ES', 'MX', 'AR', 'DK', 'DE', 'IN', 'IE', 'BR', 'SE', 'HK', 'TW']

export function isAssistantAnswers(x: Partial<AssistantAnswers>): x is AssistantAnswers {
  return (
    VIBES.some((v) => v.id === x.vibe) &&
    TEMPOS.some((v) => v.id === x.tempo) &&
    EPOCAS.some((v) => v.id === x.epoca) &&
    ORIGENS.some((v) => v.id === x.origem)
  )
}
