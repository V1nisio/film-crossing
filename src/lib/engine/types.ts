import type { AssistantAnswers } from '@/data/assistant'
import type { MovieSource } from '@/lib/sources/types'
import type { BlendResult, MovieDetails, ScoredMovie, SimilarResult } from '@/lib/types'
import type { Weights } from './weights'

export interface EngineOptions {
  /** Streamings do casal. */
  providers?: number[]
  /** Se true, prioriza/filtra o que está nesses streamings. */
  onlyProviders?: boolean
  /** IDs que não devem aparecer (ex.: filmes já vistos). */
  exclude?: number[]
  /** Pesos personalizados (Laboratório). */
  weights?: Partial<Weights>
  /** Quantos resultados devolver. */
  limit?: number
}

export interface BlendOptions extends EngineOptions {
  /**
   * Peso de cada filme de referência (soma 1). Com 2 filmes, o "balanço"
   * da tela vira [1 - balanço, balanço].
   */
  refWeights?: number[]
}

export interface AssistantOptions extends EngineOptions {
  /** Semente para variar os resultados a cada clique, de forma reproduzível. */
  seed?: number
}

/**
 * Contrato de um algoritmo de recomendação. Para criar o seu, implemente esta
 * interface (veja src/lib/engine/README.md) e registre em src/lib/engine/index.ts.
 */
export interface RecommendationEngine {
  id: string
  name: string
  description: string
  /** Filmes parecidos com UM filme de referência. */
  similar(source: MovieSource, ref: MovieDetails, opts: EngineOptions): Promise<SimilarResult>
  /** Cruzamento: filmes que agradem a DOIS (ou mais) filmes de referência ao mesmo tempo. */
  blend(source: MovieSource, refs: MovieDetails[], opts: BlendOptions): Promise<BlendResult>
  /** Recomendações a partir das respostas do assistente ("Me ajuda a escolher"). */
  assistant(source: MovieSource, answers: AssistantAnswers, opts: AssistantOptions): Promise<ScoredMovie[]>
}
