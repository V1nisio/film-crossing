import { config } from '@/lib/config'
import { heuristicV0 } from './heuristic-v0'
import type { RecommendationEngine } from './types'

/**
 * Registro de algoritmos. Para usar o seu:
 *   1. crie src/lib/engine/meu-algoritmo.ts exportando um RecommendationEngine
 *   2. adicione aqui: [meuAlgoritmo.id]: meuAlgoritmo
 *   3. defina RECOMMENDER_ENGINE=<id> no .env.local (ou passe ?motor=<id> na API)
 */
const ENGINES: Record<string, RecommendationEngine> = {
  [heuristicV0.id]: heuristicV0,
}

export function getEngine(id?: string | null): RecommendationEngine {
  return (id && ENGINES[id]) || ENGINES[config.engine] || heuristicV0
}

export function listEngines(): { id: string; name: string; description: string }[] {
  return Object.values(ENGINES).map(({ id, name, description }) => ({ id, name, description }))
}

export type { RecommendationEngine } from './types'
