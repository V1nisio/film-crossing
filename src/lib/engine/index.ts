import { config } from '@/lib/config'
import { casalV1 } from './casal-v1'
import { heuristicV0 } from './heuristic-v0'
import type { RecommendationEngine } from './types'

/**
 * Registro de algoritmos. Para usar o seu:
 *   1. crie src/lib/engine/meu-algoritmo.ts exportando um RecommendationEngine
 *   2. adicione aqui: [meuAlgoritmo.id]: meuAlgoritmo
 *   3. defina RECOMMENDER_ENGINE=<id> no .env.local (ou passe ?motor=<id> na API)
 */
const ENGINES: Record<string, RecommendationEngine> = {
  [casalV1.id]: casalV1,
  [heuristicV0.id]: heuristicV0,
}

export function getEngine(id?: string | null): RecommendationEngine {
  return (id && ENGINES[id]) || ENGINES[config.engine] || casalV1
}

/** Motor do "Feito pra vocês": o escolhido, se souber aprender o gosto do casal; senão, o casal-v1. */
export function getCoupleEngine(id?: string | null): RecommendationEngine & { couple: NonNullable<RecommendationEngine['couple']> } {
  const engine = getEngine(id)
  return engine.couple ? { ...engine, couple: engine.couple } : casalV1
}

export function listEngines(): { id: string; name: string; description: string }[] {
  return Object.values(ENGINES).map(({ id, name, description }) => ({ id, name, description }))
}

export type { RecommendationEngine } from './types'
