import type { AssistantAnswers } from '@/data/assistant'
import type { MovieSource } from '@/lib/sources/types'
import type { BlendResult, CoupleResult, MovieDetails, ScoredMovie, SimilarResult, TasteSignal } from '@/lib/types'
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

export interface CoupleOptions extends EngineOptions {
  /** Nomes do casal, usados nas explicações ("Evinha vai lembrar de…"). */
  names?: { a: string; b: string }
}

/** Sinais de gosto de cada pessoa (corações, "quero ver", votos do Match…). */
export interface CoupleTastes {
  a: TasteSignal[]
  b: TasteSignal[]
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
  /**
   * "Feito pra vocês" (opcional): aprende o gosto de cada pessoa a partir dos sinais
   * e recomenda o que agrada aos dois. Quem não implementar usa o casal-v1.
   */
  couple?(source: MovieSource, tastes: CoupleTastes, opts: CoupleOptions): Promise<CoupleResult>
}
