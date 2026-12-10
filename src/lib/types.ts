/**
 * Tipos de domínio do app. A interface NUNCA depende do formato do TMDB:
 * tudo passa por estes tipos normalizados. Assim dá para trocar a fonte de
 * dados (TMDB, demo, banco próprio...) sem mexer nas telas.
 */

export type SourceId = 'tmdb' | 'demo'

export interface Genre {
  id: number
  name: string
}

export interface Tag {
  /** ID estável (no TMDB é o ID numérico da keyword em texto; na demo é a própria tag). */
  id: string
  /** Nome para exibir (traduzido quando possível). */
  name: string
  /** Nome original (inglês, no TMDB). */
  original?: string
}

export interface Country {
  code: string
  name: string
}

export interface Person {
  id: number
  name: string
  /** Personagem (elenco) ou função (equipe). */
  role?: string
  photoPath: string | null
}

export interface Provider {
  id: number
  name: string
  logoPath: string | null
  /** Cor da marca (usada quando não há logo, ex.: modo demo). */
  color?: string
  /** Sigla curta (usada quando não há logo). */
  short?: string
}

export interface WatchInfo {
  /** Página do TMDB/JustWatch com todas as opções. */
  link: string | null
  /** Incluso na assinatura. */
  flatrate: Provider[]
  free: Provider[]
  ads: Provider[]
  rent: Provider[]
  buy: Provider[]
}

/** Resumo de filme (o que vem em listas/buscas). */
export interface Movie {
  id: number
  source: SourceId
  title: string
  originalTitle: string
  year: number | null
  releaseDate: string | null
  overview: string
  posterPath: string | null
  backdropPath: string | null
  genreIds: number[]
  rating: number
  voteCount: number
  popularity: number
  originalLanguage: string
}

/** Filme completo (página de detalhes e insumo do algoritmo). */
export interface MovieDetails extends Movie {
  genres: Genre[]
  runtime: number | null
  tagline: string | null
  countries: Country[]
  spokenLanguages: string[]
  tags: Tag[]
  directors: Person[]
  cast: Person[]
  trailerKey: string | null
  watch: WatchInfo | null
  collectionId: number | null
  collectionName: string | null
  /** Recomendados pela fonte (TMDB "recommendations"), quando carregados junto. */
  recommendations?: Movie[]
}

/** Filme como aparece num card: resumo + extras opcionais. */
export type CardMovie = Movie &
  Partial<Pick<MovieDetails, 'runtime' | 'countries' | 'tags' | 'watch' | 'genres'>>

export interface Paged<T> {
  page: number
  totalPages: number
  totalResults: number
  results: T[]
}

/* ----------------------------- Algoritmo ----------------------------- */

/** De qual filme de referência veio um motivo: 0 = A, 1 = B..., 'all' = de todos. */
export type ReasonSide = number | 'all'

export type ReasonKind =
  | 'genre'
  | 'tag'
  | 'style'
  | 'era'
  | 'origin'
  | 'people'
  | 'signal'
  | 'quality'
  | 'filter'

export interface Reason {
  kind: ReasonKind
  label: string
  side: ReasonSide
}

/** Quanto cada dimensão contribuiu (0–1) para a semelhança com uma referência. */
export interface ScoreParts {
  genres: number
  tags: number
  style: number
  era: number
  origin: number
  runtime: number
  /** Bônus de sinais externos (ex.: "quem viu X também viu Y" do TMDB). */
  signals: number
}

export interface PerReference {
  refId: number
  /** Semelhança bruta 0–1. */
  similarity: number
  /** Versão "amigável" 0–100 para exibir. */
  match: number
  parts: ScoreParts
}

export interface ScoredMovie {
  movie: CardMovie
  /** Pontuação final 0–1 (ordem da lista). */
  score: number
  /** Compatibilidade 0–100 para exibir. */
  match: number
  perRef: PerReference[]
  reasons: Reason[]
  /** Frase curta explicando a escolha. */
  summary: string
  /** Qualidade (nota + confiança nos votos) 0–1. */
  quality: number
  /** true quando não está nos streamings escolhidos (resultado de "reserva"). */
  outsideProviders?: boolean
}

export interface DnaChip {
  label: string
  kind: 'genre' | 'tag' | 'style'
}

export interface BlendResult {
  refs: MovieDetails[]
  /** Nome de "ship" do casal de filmes. */
  ship: string
  /** DNA: o que é comum a todos e o que cada referência traz sozinha. */
  dna: { shared: DnaChip[]; perRef: DnaChip[][] }
  results: ScoredMovie[]
  meta: EngineMeta
}

export interface SimilarResult {
  ref: MovieDetails
  results: ScoredMovie[]
  meta: EngineMeta
}

export interface EngineMeta {
  engine: string
  source: SourceId
  candidates: number
  detailed: number
  ms: number
  /** Havia filtro de streaming? */
  providerFilter: boolean
  /** Mensagem amigável quando precisamos relaxar algum filtro. */
  notice?: string
}

/* ------------------------- Algoritmo do casal (gosto) ------------------------- */

/** Quem é quem no casal: 'a' = pessoa 1, 'b' = pessoa 2. */
export type Who = 'a' | 'b'

/** Sinal de gosto: filme + intensidade (-1 = detestou … 1 = amou). */
export interface TasteSignal {
  id: number
  w: number
}

export interface PersonFit {
  who: Who
  /** Compatibilidade 0–100 com o gosto desta pessoa (null = ainda sem dados dessa pessoa). */
  match: number | null
  /** Filme avaliado pela pessoa que mais pesou (liked=false: lembra um que a pessoa não curtiu). */
  because?: { id: number; title: string; liked: boolean }
}

export interface CoupleScored extends ScoredMovie {
  /** [pessoa a, pessoa b] */
  people: [PersonFit, PersonFit]
}

export interface TasteChip {
  label: string
  kind: 'genre' | 'tag' | 'style' | 'country' | 'era' | 'people'
  /** Força do traço, 0–1 (sempre positiva, também nos "dislikes"). */
  weight: number
}

export interface TasteProfileSummary {
  who: Who
  /** Quantos sinais válidos a pessoa tem. */
  signals: number
  /** Até 8, mais fortes primeiro. */
  likes: TasteChip[]
  /** Até 4, mais fortes primeiro. */
  dislikes: TasteChip[]
}

export interface CoupleResult {
  profiles: [TasteProfileSummary, TasteProfileSummary]
  /** O que as duas pessoas curtem. */
  shared: TasteChip[]
  results: CoupleScored[]
  meta: EngineMeta & { coldStart?: boolean }
}
