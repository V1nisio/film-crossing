import type { SourceId } from './types'

/**
 * Configuração lida das variáveis de ambiente (arquivo .env.local ou painel da Vercel).
 *
 * - TMDB_ACCESS_TOKEN: "Token de leitura da API" (v4, começa com "eyJ...") — recomendado
 * - TMDB_API_KEY: "Chave da API" (v3, 32 caracteres) — alternativa
 * - TMDB_REGION: país para streamings/lançamentos (padrão BR)
 * - TMDB_LANGUAGE: idioma das sinopses e títulos (padrão pt-BR)
 * - RECOMMENDER_ENGINE: qual algoritmo usar (padrão "casal-v1"; o "heuristico-v0" continua disponível)
 *
 * Sem token/chave o app roda no MODO DEMONSTRAÇÃO, com um catálogo local.
 */
export const config = {
  tmdb: {
    accessToken: process.env.TMDB_ACCESS_TOKEN?.trim() || '',
    apiKey: process.env.TMDB_API_KEY?.trim() || '',
  },
  region: (process.env.TMDB_REGION?.trim() || 'BR').toUpperCase(),
  language: process.env.TMDB_LANGUAGE?.trim() || 'pt-BR',
  engine: process.env.RECOMMENDER_ENGINE?.trim() || 'casal-v1',
}

export function hasTmdbCredentials(): boolean {
  return Boolean(config.tmdb.accessToken || config.tmdb.apiKey)
}

export function currentSourceId(): SourceId {
  return hasTmdbCredentials() ? 'tmdb' : 'demo'
}
