import 'server-only'
import { hasTmdbCredentials } from '@/lib/config'
import { demoSource } from './demo'
import { tmdbSource } from './tmdb'
import type { MovieSource } from './types'

export { SourceError } from './types'
export type { MovieSource } from './types'

/** Fonte ativa: TMDB quando há chave configurada; senão, o catálogo de demonstração. */
export function getSource(): MovieSource {
  return hasTmdbCredentials() ? tmdbSource : demoSource
}
