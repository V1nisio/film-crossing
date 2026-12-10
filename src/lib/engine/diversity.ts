import type { Features } from './features'
import { itemSimilarity } from './similarity'

/**
 * Diversificação por MMR (Maximal Marginal Relevance): escolhe, um a um, o item
 * com melhor equilíbrio entre "nota alta" e "diferente dos já escolhidos".
 * Evita uma lista com 5 filmes da mesma franquia.
 *
 * lambda = 1 → só a nota importa · lambda = 0 → só a variedade importa.
 */
export function diversify<T>(
  items: T[],
  score: (item: T) => number,
  features: (item: T) => Features,
  k: number,
  lambda = 0.82,
): T[] {
  const rest = items.slice()
  const selected: T[] = []
  while (selected.length < k && rest.length) {
    let bestIndex = 0
    let bestValue = -Infinity
    for (let i = 0; i < rest.length; i++) {
      const f = features(rest[i])
      let maxSim = 0
      for (const s of selected) maxSim = Math.max(maxSim, itemSimilarity(f, features(s)))
      const value = lambda * score(rest[i]) - (1 - lambda) * maxSim
      if (value > bestValue) {
        bestValue = value
        bestIndex = i
      }
    }
    selected.push(rest.splice(bestIndex, 1)[0])
  }
  return selected
}
