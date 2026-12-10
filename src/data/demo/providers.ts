import type { Provider } from '@/lib/types'

/**
 * Streamings usados no MODO DEMONSTRAÇÃO. Os IDs são os mesmos do TMDB,
 * então as escolhas salvas continuam valendo quando você ligar a API real.
 * A disponibilidade dos filmes da demo é FICTÍCIA.
 */
export const DEMO_PROVIDERS: Provider[] = [
  { id: 8, name: 'Netflix', logoPath: null, color: '#E50914', short: 'N' },
  { id: 119, name: 'Prime Video', logoPath: null, color: '#1A98FF', short: 'prime' },
  { id: 337, name: 'Disney Plus', logoPath: null, color: '#113CCF', short: 'D+' },
  { id: 1899, name: 'HBO Max', logoPath: null, color: '#5B2EFF', short: 'max' },
  { id: 307, name: 'Globoplay', logoPath: null, color: '#F2552C', short: 'G' },
  { id: 350, name: 'Apple TV+', logoPath: null, color: '#1D1D1F', short: 'tv+' },
  { id: 531, name: 'Paramount Plus', logoPath: null, color: '#0064FF', short: 'P+' },
  { id: 11, name: 'MUBI', logoPath: null, color: '#14171C', short: 'MUBI' },
  { id: 283, name: 'Crunchyroll', logoPath: null, color: '#F47521', short: 'CR' },
]

export const DEMO_PROVIDER_BY_ID = new Map(DEMO_PROVIDERS.map((p) => [p.id, p]))
