import type { DiscoverFilters } from '@/lib/filters'

/**
 * "Climas" — categorias curadas com cara de date. Cada uma é só uma combinação
 * de filtros, então é fácil criar novas: copie um item e ajuste.
 */
export interface Mood {
  slug: string
  title: string
  emoji: string
  description: string
  colors: [string, string]
  filters: DiscoverFilters
}

export const MOODS: Mood[] = [
  {
    slug: 'pra-se-apaixonar',
    title: 'Pra se apaixonar de novo',
    emoji: '💘',
    description: 'Romances muito bem avaliados, daqueles que dão vontade de mandar mensagem fofa.',
    colors: ['#ff5c8a', '#8f1d4f'],
    filters: { genres: [10749], sort: 'avaliacao', minVotes: 800 },
  },
  {
    slug: 'comedia-romantica',
    title: 'Comédia romântica de domingo',
    emoji: '😍',
    description: 'Leve, engraçada e com final feliz. Perfeita pra ver de pijama.',
    colors: ['#ffb36b', '#ff5c8a'],
    filters: { genres: [10749, 35], genreMode: 'and', sort: 'popularidade', minVotes: 300 },
  },
  {
    slug: 'chorar-juntinhos',
    title: 'Pra chorar abraçadinhos',
    emoji: '😭',
    description: 'Dramas românticos de apertar o coração. Separe os lencinhos.',
    colors: ['#8e6cf0', '#3a1f6e'],
    filters: { genres: [18, 10749], genreMode: 'and', sort: 'avaliacao', minVotes: 500 },
  },
  {
    slug: 'segurar-a-mao',
    title: 'Suspense pra segurar a mão',
    emoji: '😱',
    description: 'Thrillers e terrores bem avaliados — desculpa perfeita pra ficar grudadinho.',
    colors: ['#475569', '#0f172a'],
    filters: { genres: [53, 27], genreMode: 'or', sort: 'popularidade', minRating: 6.6, minVotes: 800 },
  },
  {
    slug: 'amor-nas-estrelas',
    title: 'Amor nas estrelas',
    emoji: '🚀',
    description: 'Quando ficção científica e romance se encontram.',
    colors: ['#5ab9ff', '#6d28d9'],
    filters: { genres: [878, 10749], genreMode: 'and', sort: 'popularidade', minVotes: 150 },
  },
  {
    slug: 'coracao-quentinho',
    title: 'Animação pra aquecer o coração',
    emoji: '🧸',
    description: 'Animações fofas e emocionantes, pra qualquer idade.',
    colors: ['#ffd166', '#f08a5d'],
    filters: { genres: [16, 10751], genreMode: 'and', sort: 'avaliacao', minVotes: 500 },
  },
  {
    slug: 'aventura-a-dois',
    title: 'Aventura a dois',
    emoji: '🗺️',
    description: 'Mundos fantásticos e jornadas épicas pra embarcar juntos.',
    colors: ['#3ec7a5', '#14532d'],
    filters: { genres: [12, 14], genreMode: 'or', sort: 'popularidade', minRating: 6.8, minVotes: 1000 },
  },
  {
    slug: 'pra-pensar-junto',
    title: 'Pra discutir depois',
    emoji: '🤯',
    description: 'Ficção científica e mistério que rendem conversa até de madrugada.',
    colors: ['#7c83fd', '#1e1b4b'],
    filters: { genres: [878, 9648], genreMode: 'or', sort: 'avaliacao', minRating: 7.2, minVotes: 1500 },
  },
  {
    slug: 'noite-de-risada',
    title: 'Noite de risada',
    emoji: '😂',
    description: 'Comédias pra rir até a barriga doer (sem drama no meio).',
    colors: ['#facc15', '#ea580c'],
    filters: { genres: [35], excludeGenres: [18, 27], sort: 'popularidade', minRating: 6.6, minVotes: 1000 },
  },
  {
    slug: 'classicos-do-amor',
    title: 'Clássicos do amor',
    emoji: '🎞️',
    description: 'Romances de antes de 1995 que todo casal deveria ver uma vez.',
    colors: ['#d6a35c', '#5b2c1d'],
    filters: { genres: [10749], yearTo: 1995, sort: 'avaliacao', minVotes: 300 },
  },
  {
    slug: 'feito-no-brasil',
    title: 'Feito no Brasil',
    emoji: '💚',
    description: 'O melhor do cinema nacional, do sertão à cidade grande.',
    colors: ['#22c55e', '#1d4ed8'],
    filters: { countries: ['BR'], sort: 'avaliacao', minVotes: 80 },
  },
  {
    slug: 'amor-pelo-mundo',
    title: 'Amor pelo mundo',
    emoji: '🌍',
    description: 'Romances da França, Coreia, Japão, Itália e Espanha. Bora viajar sem sair do sofá.',
    colors: ['#f472b6', '#0ea5e9'],
    filters: { genres: [10749], countries: ['FR', 'KR', 'JP', 'IT', 'ES'], sort: 'avaliacao', minVotes: 150 },
  },
  {
    slug: 'pra-cantar-junto',
    title: 'Pra cantar junto',
    emoji: '🎶',
    description: 'Musicais e filmes com trilha sonora que gruda.',
    colors: ['#e879f9', '#7c3aed'],
    filters: { genres: [10402], sort: 'popularidade', minVotes: 300 },
  },
  {
    slug: 'curtinhos',
    title: 'Curtinhos pra dia de semana',
    emoji: '⏱️',
    description: 'Filmes bons com menos de 1h40. Dá tempo de ver e ainda dormir cedo.',
    colors: ['#2dd4bf', '#0f766e'],
    filters: { runtimeMin: 60, runtimeMax: 100, minRating: 7, sort: 'popularidade', minVotes: 500 },
  },
  {
    slug: 'joias-escondidas',
    title: 'Joias escondidas',
    emoji: '💎',
    description: 'Filmes muito bem avaliados que pouca gente viu. Pra impressionar o mozão.',
    colors: ['#38bdf8', '#312e81'],
    filters: { minRating: 7.4, minVotes: 150, maxVotes: 1500, sort: 'avaliacao' },
  },
]

export const MOOD_BY_SLUG = new Map(MOODS.map((m) => [m.slug, m]))
