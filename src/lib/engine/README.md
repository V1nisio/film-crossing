# Algoritmos de recomendação

Esta pasta guarda o "cérebro" do app. A interface (telas) e a API **não sabem como
o algoritmo funciona**: elas só chamam um `RecommendationEngine`. Para criar o seu
algoritmo, basta implementar essa interface e registrá-la.

```
src/lib/engine/
├── types.ts         ← contrato (RecommendationEngine, opções)
├── index.ts         ← registro de algoritmos + getEngine()
├── weights.ts       ← pesos padrão (e o que cada um significa)
├── heuristic-v0.ts  ← algoritmo atual (blend, similar, assistant)
├── candidates.ts    ← de onde vêm os candidatos
├── features.ts      ← transforma um filme em "características"
├── similarity.ts    ← compara características (Dice, sobreposição, época…)
├── diversity.ts     ← evita 10 resultados iguais (MMR)
└── explain.ts       ← gera os "porquês", o resumo, o DNA e o nome do ship
```

## O contrato

```ts
interface RecommendationEngine {
  id: string
  name: string
  description: string
  similar(source, ref, opts): Promise<SimilarResult>      // "Parecidos com…"
  blend(source, refs, opts): Promise<BlendResult>         // "Cruzar" (2+ filmes)
  assistant(source, answers, opts): Promise<ScoredMovie[]> // "Me ajuda a escolher"
}
```

- `source` é a fonte de dados (`MovieSource`: TMDB ou demo). O algoritmo **nunca**
  chama o TMDB direto — assim funciona igual com qualquer fonte.
- `opts` traz streamings do casal, filmes a excluir (já vistos), pesos e limite.
- Cada resultado (`ScoredMovie`) tem: `score` (0–1, ordena a lista), `match`
  (0–100, exibido), `perRef` (semelhança com cada filme de referência e o detalhamento
  por dimensão), `reasons` (chips de explicação, com o "lado" A/B/ambos) e `summary`.

## Como funciona o `heuristico-v0`

1. **Candidatos** (`candidates.ts`): recomendações do TMDB de cada referência
   ("quem viu X também viu"), filmes semelhantes, outros filmes do mesmo diretor e
   buscas no `discover` combinando gêneros e temas dos dois filmes (e, se houver,
   filtrando pelos streamings do casal). Cada candidato guarda **sinais** de onde veio
   (`rec:ID`, `sim:ID`, `dir:ID`, `genre:*`, `tag:*`, `prov`).
2. **Pré-seleção**: com dados baratos (gêneros, ano, idioma, sinais) escolhe os 44
   mais promissores — detalhar cada filme custa uma chamada ao TMDB.
3. **Detalhes**: busca tags, países, diretor, duração e streamings desses 44.
4. **Semelhança com cada referência** (`similarity.ts`), soma ponderada de:
   - `genres` — coeficiente de Dice entre os gêneros;
   - `tags` — sobreposição dos temas, com peso por tag (tags genéricas valem menos,
     tags de estilo valem mais) e saturação (5 temas em comum ≈ máximo);
   - `style` — tags de estilo em comum ("humor ácido", "não linear"…), mesmo diretor,
     mesma franquia/coleção;
   - `era` — proximidade do ano (decai com a distância);
   - `origin` — mesmo país / idioma original;
   - `runtime` — duração parecida;
   - mais um bônus de **sinais** (ex.: o TMDB recomenda esse filme a partir da referência).
5. **Cruzamento**: as semelhanças com A e com B são combinadas por **média geométrica
   ponderada** (o "balanço" da tela muda os pesos). A média geométrica pune quem agrada
   só um lado: 0,9 × 0,1 dá 0,3, enquanto 0,5 × 0,5 dá 0,5.
6. **Nota final** = `(1 − quality) × cruzamento + quality × qualidade + bônus de DNA comum`.
   A qualidade usa a nota do público com "desconfiança" quando há poucos votos.
7. **Streamings**: se o casal pediu "só nos nossos", filtra; se sobrarem menos de 8,
   completa com outros e marca como "fora dos seus streamings".
8. **Diversidade (MMR)**: escolhe resultados bons mas diferentes entre si.
9. **Explicações**: motivos com o lado de origem (A, B ou ambos), frase-resumo
   ("Tem o romance de X e o tema “viagem no tempo” de Y"), DNA do casal e o ship.
10. **Match %**: o score passa por uma sigmoide para virar uma porcentagem amigável.

## Testando e calibrando

- **Laboratório** (telas Cruzar e Parecidos): sliders para cada peso. A API recebe
  `?pesos=genres:0.4,tags:0.2` e devolve o ranking novo. Clique em "Ver cálculo" em
  qualquer resultado para ver a pontuação de cada dimensão.
- **Terminal**, com o catálogo demo (sem chave):
  ```bash
  npm run testar -- "Interestelar" "Questão de Tempo"
  npm run testar -- "La La Land" --pesos tags:0.5,style:0.3 --limite 5
  npm run testar -- --catalogo
  ```
- **API direto**: `GET /api/cruzar?ids=157336,122906&balanco=0.5&pesos=tags:0.5`
  ou `GET /api/parecidos?id=313369`. Some `&motor=<id>` para usar outro algoritmo.

## Criando o seu algoritmo

1. Copie `heuristic-v0.ts` para `meu-algoritmo.ts` (ou comece do zero) e exporte um
   objeto que implemente `RecommendationEngine`, com um `id` novo (ex.: `meu-v1`).
2. Registre em `index.ts`:
   ```ts
   const ENGINES = {
     [heuristicV0.id]: heuristicV0,
     [meuAlgoritmo.id]: meuAlgoritmo,
   }
   ```
3. Teste com `?motor=meu-v1` na API (ou `--motor meu-v1` no `npm run testar`).
4. Quando estiver bom, deixe como padrão com `RECOMMENDER_ENGINE=meu-v1` no
   `.env.local` / na Vercel.

## Ideias para as próximas versões

- **Embeddings de sinopse e temas**: transformar sinopse + tags em vetores (com um
  modelo de embeddings) e usar a distância de cosseno como dimensão "vibe". Resolve
  boa parte da limitação de "estilo" ser aproximado por tags.
- **Aprender com vocês**: as notas em corações da lista "Já vimos" e os votos do Modo
  Match são ótimos dados de treino. Comece ajustando os pesos para maximizar a nota dos
  filmes que vocês amaram; depois, um modelo simples (regressão logística) por casal.
- **Filtragem colaborativa**: com várias pessoas usando o app (precisaria de banco de
  dados), "casais parecidos com vocês também curtiram".
- **LLM como juiz/explicador**: reordenar os 20 primeiros e escrever explicações mais
  naturais ("é o meio-termo perfeito entre a melancolia de A e o humor de B").
- **Cache de características**: guardar os detalhes dos filmes num banco (Supabase,
  Vercel KV/Upstash) para cruzar sem bater tantas vezes no TMDB.
