import type { DiscoverFilters } from '@/lib/filters'
import type { Movie, MovieDetails, Paged, Provider, SourceId, Tag } from '@/lib/types'

/**
 * Contrato de uma fonte de dados de filmes. Hoje existem duas:
 * - `tmdb`: API do The Movie Database (dados reais)
 * - `demo`: catálogo local para testar sem chave
 *
 * Quer usar um banco próprio no futuro? Implemente esta interface.
 */
export interface MovieSource {
  id: SourceId
  region: string
  search(query: string, opts?: { year?: number }): Promise<Movie[]>
  /** `full` inclui elenco, trailer e recomendações (página de detalhes). */
  getMovie(id: number, opts?: { full?: boolean }): Promise<MovieDetails | null>
  getMovies(ids: number[], opts?: { full?: boolean }): Promise<MovieDetails[]>
  discover(filters: DiscoverFilters): Promise<Paged<Movie>>
  trending(): Promise<Movie[]>
  /** "Quem gostou deste também gostou de..." */
  recommendations(id: number, page?: number): Promise<Movie[]>
  /** Semelhantes por gênero/tags segundo a fonte. */
  similar(id: number): Promise<Movie[]>
  /** Streamings disponíveis na região. */
  providers(): Promise<Provider[]>
  /** Busca tags pelo nome (para filtros por tema). */
  findTags(query: string): Promise<Tag[]>
}

/** Erro com mensagem amigável para mostrar na tela. */
export class SourceError extends Error {
  status: number
  constructor(message: string, status = 500) {
    super(message)
    this.name = 'SourceError'
    this.status = status
  }
}
