import type { Genre } from '@/lib/types'

export interface GenreInfo extends Genre {
  emoji: string
  /** Gradiente usado nos cards de categoria. */
  colors: [string, string]
  /** Expressão usada em frases: "Tem {phrase} de Filme X". */
  phrase: string
}

/** Gêneros de filme do TMDB com nomes em PT-BR (IDs estáveis). */
export const GENRES: GenreInfo[] = [
  { id: 10749, name: 'Romance', emoji: '💘', colors: ['#ff5c8a', '#b0306a'], phrase: 'o romance' },
  { id: 35, name: 'Comédia', emoji: '😂', colors: ['#ffb347', '#ff6f61'], phrase: 'o humor' },
  { id: 18, name: 'Drama', emoji: '🎭', colors: ['#8e6cf0', '#4b2f8f'], phrase: 'o drama' },
  { id: 28, name: 'Ação', emoji: '💥', colors: ['#ff6a3d', '#9c1d1d'], phrase: 'a ação' },
  { id: 12, name: 'Aventura', emoji: '🗺️', colors: ['#3ec7a5', '#16675a'], phrase: 'a aventura' },
  { id: 16, name: 'Animação', emoji: '🧸', colors: ['#ffd166', '#f08a5d'], phrase: 'a animação' },
  { id: 878, name: 'Ficção científica', emoji: '🚀', colors: ['#5ab9ff', '#2b3f9e'], phrase: 'a ficção científica' },
  { id: 14, name: 'Fantasia', emoji: '🧚', colors: ['#c084fc', '#6d28d9'], phrase: 'a fantasia' },
  { id: 53, name: 'Thriller', emoji: '😰', colors: ['#64748b', '#1e293b'], phrase: 'o suspense' },
  { id: 9648, name: 'Mistério', emoji: '🕵️', colors: ['#7c83fd', '#2e2a72'], phrase: 'o mistério' },
  { id: 27, name: 'Terror', emoji: '👻', colors: ['#7f1d1d', '#111111'], phrase: 'o terror' },
  { id: 80, name: 'Crime', emoji: '🔪', colors: ['#a3a3a3', '#3f1d2b'], phrase: 'o crime' },
  { id: 10751, name: 'Família', emoji: '🏡', colors: ['#7bd389', '#2f7d5b'], phrase: 'o clima família' },
  { id: 10402, name: 'Música', emoji: '🎶', colors: ['#f472b6', '#7c3aed'], phrase: 'a música' },
  { id: 36, name: 'História', emoji: '📜', colors: ['#d6a35c', '#6b4423'], phrase: 'o pano de fundo histórico' },
  { id: 10752, name: 'Guerra', emoji: '🎖️', colors: ['#8a9a5b', '#33402a'], phrase: 'a guerra' },
  { id: 37, name: 'Faroeste', emoji: '🤠', colors: ['#e0a96d', '#7a3e1d'], phrase: 'o faroeste' },
  { id: 99, name: 'Documentário', emoji: '🎥', colors: ['#94a3b8', '#334155'], phrase: 'o olhar documental' },
  { id: 10770, name: 'Cinema TV', emoji: '📺', colors: ['#a1a1aa', '#3f3f46'], phrase: 'o jeitão de filme de TV' },
]

export const GENRE_BY_ID = new Map(GENRES.map((g) => [g.id, g]))

export function genreName(id: number): string {
  return GENRE_BY_ID.get(id)?.name ?? 'Outro'
}

export function genrePhrase(id: number): string {
  return GENRE_BY_ID.get(id)?.phrase ?? 'o clima'
}
