/**
 * Formato dos filmes do catálogo de DEMONSTRAÇÃO (usado quando não há chave do TMDB).
 *
 * Os dados são aproximados e servem para testar a interface e o algoritmo
 * offline. A disponibilidade em streaming aqui é FICTÍCIA.
 */
export interface DemoMovie {
  /** ID interno da demo (1..N). Não é o ID do TMDB. */
  id: number
  /** Título como lançado no Brasil. */
  title: string
  originalTitle: string
  year: number
  /** Duração em minutos. */
  runtime: number
  /**
   * IDs de gênero do TMDB:
   * 28 Ação, 12 Aventura, 16 Animação, 35 Comédia, 80 Crime, 99 Documentário,
   * 18 Drama, 10751 Família, 14 Fantasia, 36 História, 27 Terror, 10402 Música,
   * 9648 Mistério, 10749 Romance, 878 Ficção científica, 10770 Cinema TV,
   * 53 Thriller, 10752 Guerra, 37 Faroeste
   */
  genres: number[]
  /** Países de origem (ISO 3166-1 alfa-2), ex.: ['US'], ['KR'], ['BR']. */
  countries: string[]
  /** Idioma original (ISO 639-1), ex.: 'en', 'ko', 'pt'. */
  language: string
  /** Nota média aproximada (0–10, estilo TMDB). */
  rating: number
  /** Número aproximado de votos. */
  votes: number
  /** Popularidade relativa 0–100 (usada para "em alta"). */
  popularity: number
  directors: string[]
  /** 3–4 nomes principais do elenco. */
  cast: string[]
  /** 5–9 tags em PT-BR, preferencialmente do vocabulário controlado (DEMO_TAG_VOCABULARY). */
  tags: string[]
  /** Sinopse curta e original (2–3 frases), sem spoilers. */
  overview: string
  tagline?: string
  /** IDs de streaming (FICTÍCIOS na demo). Ver DEMO_PROVIDERS. */
  providers: number[]
  /** Filmes da mesma série/franquia compartilham esse valor, ex.: 'trilogia-antes'. */
  collection?: string
}

/**
 * Vocabulário controlado de tags da demo. Usar as mesmas palavras em vários
 * filmes é o que permite ao algoritmo achar semelhanças.
 */
export const DEMO_TAG_VOCABULARY = [
  // relacionamentos e temas
  'amor', 'primeiro amor', 'amor proibido', 'amor impossível', 'segunda chance',
  'casamento', 'triângulo amoroso', 'inimigos que se apaixonam', 'relacionamento à distância',
  'encontro casual', 'reencontro', 'separação', 'amizade', 'família', 'pai e filho',
  'mãe e filha', 'amadurecimento', 'luto', 'solidão', 'saudade', 'destino', 'memória',
  'diferença de classes', 'identidade', 'sonhos', 'ambição', 'liberdade', 'sacrifício',
  'lgbtqia+', 'terceira idade', 'infância',
  // ficção científica e fantasia
  'viagem no tempo', 'loop temporal', 'espaço sideral', 'inteligência artificial',
  'realidade alternativa', 'multiverso', 'magia', 'espíritos', 'mitologia', 'fim do mundo',
  'distopia', 'super-herói', 'monstros', 'alienígenas', 'robôs', 'troca de corpos',
  // crime e suspense
  'assalto', 'golpe', 'investigação', 'assassinato', 'vingança', 'serial killer', 'máfia',
  'conspiração', 'sobrevivência', 'casa assombrada', 'zumbis', 'paranoia', 'segredo de família',
  'possessão',
  // lugares e contextos
  'cidade grande', 'cidade pequena', 'paris', 'nova york', 'londres', 'tóquio', 'roma',
  'itália', 'praia', 'viagem', 'road trip', 'natal', 'verão', 'escola', 'faculdade',
  'hollywood', 'favela', 'sertão', 'ditadura', 'guerra', 'segunda guerra mundial',
  'drama de época', 'realeza', 'periferia', 'trabalho',
  // artes e atividades
  'música', 'dança', 'jazz', 'cinema dentro do cinema', 'escritor', 'arte', 'culinária',
  'esporte',
  // estilo e tom (o algoritmo dá peso extra a estes)
  'narrativa não linear', 'humor ácido', 'sátira', 'surrealismo', 'realismo mágico',
  'preto e branco', 'falso documentário', 'noir', 'musical', 'anime', 'stop motion',
  'filme contemplativo', 'feel-good', 'reviravolta', 'agridoce', 'nostálgico',
  'visual deslumbrante', 'filosófico', 'tensão crescente', 'humor nonsense',
  'conto de fadas', 'comédia romântica', 'quebra da quarta parede', 'diálogos afiados',
  'crítica social',
  // origem do roteiro
  'baseado em fatos reais', 'baseado em livro',
] as const
