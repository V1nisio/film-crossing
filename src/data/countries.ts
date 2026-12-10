/** Países em destaque no "Pelo mundo" e nos filtros (ISO 3166-1 alfa-2). */
export interface CountryInfo {
  code: string
  name: string
  /** Frase curta para o card "pelo mundo". */
  vibe: string
  language?: string
}

export const FEATURED_COUNTRIES: CountryInfo[] = [
  { code: 'BR', name: 'Brasil', vibe: 'Do sertão à favela, com muito coração', language: 'pt' },
  { code: 'KR', name: 'Coreia do Sul', vibe: 'Romances intensos e suspenses de tirar o fôlego', language: 'ko' },
  { code: 'JP', name: 'Japão', vibe: 'Animações mágicas e dramas delicados', language: 'ja' },
  { code: 'FR', name: 'França', vibe: 'Amor, Paris e conversas infinitas', language: 'fr' },
  { code: 'IT', name: 'Itália', vibe: 'Paixão, família e paisagens de suspirar', language: 'it' },
  { code: 'ES', name: 'Espanha', vibe: 'Drama, cor e muito sentimento', language: 'es' },
  { code: 'GB', name: 'Reino Unido', vibe: 'Comédias românticas e charme britânico', language: 'en' },
  { code: 'US', name: 'Estados Unidos', vibe: 'Os clássicos de Hollywood', language: 'en' },
  { code: 'MX', name: 'México', vibe: 'Histórias quentes e cheias de vida', language: 'es' },
  { code: 'AR', name: 'Argentina', vibe: 'Roteiros espertos e humor afiado', language: 'es' },
  { code: 'IN', name: 'Índia', vibe: 'Romance, música e dança sem moderação', language: 'hi' },
  { code: 'DE', name: 'Alemanha', vibe: 'Histórias fortes e bem contadas', language: 'de' },
  { code: 'DK', name: 'Dinamarca', vibe: 'Dramas humanos e humor seco', language: 'da' },
  { code: 'SE', name: 'Suécia', vibe: 'Silêncios que dizem muito', language: 'sv' },
  { code: 'IE', name: 'Irlanda', vibe: 'Música, chuva e romance', language: 'en' },
  { code: 'CN', name: 'China', vibe: 'Épicos e romances de época', language: 'zh' },
  { code: 'HK', name: 'Hong Kong', vibe: 'Neon, saudade e amores impossíveis', language: 'cn' },
  { code: 'TW', name: 'Taiwan', vibe: 'Romances juvenis de apertar o peito', language: 'zh' },
  { code: 'TH', name: 'Tailândia', vibe: 'Comédias e dramas cheios de alma', language: 'th' },
  { code: 'IR', name: 'Irã', vibe: 'Cinema humano e poderoso', language: 'fa' },
  { code: 'AU', name: 'Austrália', vibe: 'Aventuras e personagens excêntricos', language: 'en' },
  { code: 'CA', name: 'Canadá', vibe: 'Indies sensíveis e criativos', language: 'en' },
  { code: 'PT', name: 'Portugal', vibe: 'Saudade em forma de cinema', language: 'pt' },
  { code: 'CO', name: 'Colômbia', vibe: 'Realismo mágico na tela', language: 'es' },
]

export const COUNTRY_BY_CODE = new Map(FEATURED_COUNTRIES.map((c) => [c.code, c]))

/** Idiomas originais mais comuns, para o filtro do Explorar. */
export const LANGUAGES: { code: string; name: string }[] = [
  { code: 'pt', name: 'Português' },
  { code: 'en', name: 'Inglês' },
  { code: 'es', name: 'Espanhol' },
  { code: 'fr', name: 'Francês' },
  { code: 'it', name: 'Italiano' },
  { code: 'ko', name: 'Coreano' },
  { code: 'ja', name: 'Japonês' },
  { code: 'de', name: 'Alemão' },
  { code: 'hi', name: 'Hindi' },
  { code: 'zh', name: 'Mandarim' },
  { code: 'cn', name: 'Cantonês' },
  { code: 'da', name: 'Dinamarquês' },
  { code: 'sv', name: 'Sueco' },
  { code: 'fa', name: 'Persa' },
  { code: 'th', name: 'Tailandês' },
]
