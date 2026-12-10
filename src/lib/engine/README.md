# Algoritmos de recomendação

Esta pasta guarda o "cérebro" do app. A interface (telas) e a API **não sabem como
o algoritmo funciona**: elas só chamam um `RecommendationEngine`. Para criar o seu
algoritmo, basta implementar essa interface e registrá-la.

```
src/lib/engine/
├── types.ts         ← contrato (RecommendationEngine, opções)
├── index.ts         ← registro de algoritmos + getEngine() / getCoupleEngine()
├── weights.ts       ← pesos padrão (e o que cada um significa)
├── casal-v1.ts      ← algoritmo padrão: aprende o gosto de cada pessoa ("Feito pra vocês")
├── taste.ts         ← perfil de gosto (sinais → traços curtidos/não curtidos → chips)
├── heuristic-v0.ts  ← cruzar, parecidos e assistente (o casal-v1 reaproveita)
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
  couple?(source, tastes, opts): Promise<CoupleResult>     // "Feito pra vocês" (opcional)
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

## `casal-v1`: o algoritmo do casal (padrão)

O `heuristico-v0` compara filmes com filmes. O `casal-v1` aprende **pessoas**: cada uma
manda sinais sobre filmes, o algoritmo monta o gosto de cada pessoa e recomenda o que agrada às duas.
Para cruzar, parecidos e assistente ele usa o v0 (é o mesmo objeto, com `couple` a mais).

**Sinais** (`TasteSignal = { id, w }`, `w` de -1 a 1) — o app manda, por pessoa:

| Sinal | Peso |
| --- | --- |
| 5 ♥ / 4 ♥ / 3 ♥ / 2 ♥ / 1 ♥ em "Já vimos" | 1 / 0,7 / 0,2 / −0,5 / −0,9 |
| "Quero ver" | 0,4 |
| Item da lista sem dono | 0,25 |
| Like / dislike no Match | 0,3 / −0,35 |

**Como funciona** (`couple()` em `casal-v1.ts`):

1. **Limpa os sinais** (`cleanSignals`): até 40 por pessoa, sem repetir filme (vale o mais
   forte). Ninguém curtiu nada ainda? Devolve vazio com `meta.coldStart = true` (não é erro).
2. **Detalha os mais fortes**: até 9 "curti" + 3 "não curti" por pessoa (`getMovies` com
   `full: true`, que traz a direção e — no TMDB — as recomendações de graça).
3. **Perfil** (`taste.ts`): para cada traço (gênero, tema, estilo, país, idioma, direção,
   década), a parcela do que a pessoa curtiu que tem esse traço (`pos`) e a parcela do que
   a pessoa não curtiu (`neg`). O saldo `net = pos − 0,8 × neg × escala`, em que a escala é
   "quantos não curti em relação aos curti" — um único 1 ♥ em Titanic no meio de vários
   romances amados não apaga o gosto por romance. O perfil vira chips (`likes`, `dislikes`
   e `shared`, o que as duas pessoas curtem).
4. **Candidatos**: `gatherCandidates` com o filme mais forte de cada pessoa (a função já cruza
   gêneros e temas dos dois), recomendações dos 3 favoritos seguintes de cada uma, e buscas
   guiadas pelo perfil: gênero favorito de uma × da outra, temas e países que as duas curtem,
   direção que aparece em 2+ filmes curtidos, e o gosto dentro dos streamings do casal.
5. **Pré-seleção barata** (gênero, ano, idioma, sinais) e detalhes de ~40 candidatos.
6. **Afinidade de cada pessoa** com um candidato:
   - 62% **vizinhos**: semelhança (`compare`, a mesma do v0) com os filmes que ela curtiu,
     pesada pela intensidade do sinal (`0,7 × melhor + 0,3 × média dos 3 melhores`);
   - 38% **encaixe no perfil** (`profileFit`): gêneros, temas/estilo, época, origem e duração
     contra o saldo de cada traço (traços do que a pessoa não curtiu entram negativos);
   - **menos** uma penalidade se lembrar muito um filme que a pessoa não curtiu
     (semelhança acima de 0,38 × intensidade do "não curti").
7. **Casal = média geométrica** das duas afinidades: só sobe o que agrada às duas pessoas.
   Se só uma tem "curti", usa a afinidade dessa pessoa com 10% de desconto (`coldStart = true`); os
   "não curti" de quem ainda não curtiu nada continuam podendo vetar.
8. **Nota final** = `(1 − quality) × casal + quality × qualidade + bônus` (até +0,08 por
   gêneros/temas que as duas curtem). A % de cada pessoa usa a mesma régua, então a % do
   casal sempre fica entre as duas.
9. **Streamings, diversidade e explicações**: igual ao v0 (filtro com aviso, MMR) e motivos
   com o lado de cada pessoa (`side` 0 = pessoa 1, 1 = pessoa 2, `'all'` = as duas):
   "Lembra Vidas Passadas" (o filme curtido mais parecido **no conteúdo**), "Fãs de X curtem",
   temas, estilo, direção, franquia, país e década que cada uma curte. A frase usa os nomes:
   "Evinha vai lembrar de Vidas Passadas; Vini, de Interestelar." e `people[i].because`
   diz qual filme avaliado mais pesou (ou o "não curti" que o filme lembra).

**API**: `GET /api/para-voces?a=550:1,13:0.7,680:-0.9&b=157336:1&nomes=Evinha,Vini&streamings=8,119&meus=1&excluir=1,2&limite=18`
(aceita `pesos=` e `motor=`; se o motor escolhido não tiver `couple`, usa o casal-v1).

**Terminal** (catálogo demo):

```bash
npm run testar -- --casal "a=Vidas Passadas:5,Antes do Amanhecer:4,Titanic:1" "b=Interestelar:5,A Origem:4" --nomes Evinha,Vini
# nota 1–5 = corações · :quero · :lista · :like · :dislike · :0.7 = peso direto · --streamings 8,119
```

**Para evoluir o casal-v1**

- **Calibrar com os dados de vocês**: guardem, para cada sugestão, se viraram "quero ver"/
  "vimos e amamos". Com algumas dezenas de exemplos dá para ajustar `NEIGHBOR_SHARE`,
  `DISLIKE_THRESHOLD`, os pesos dos sinais e os `Weights` para maximizar os acertos.
- **Modelo por pessoa**: troque a soma de traços por uma regressão logística (traços →
  curtiu/não curtiu) treinada com os sinais de cada pessoa; a média geométrica continua
  sendo a "regra do casal".
- **Tempo**: dê menos peso a sinais antigos (decaimento por data) — o gosto muda.
- **Exploração**: reserve 1 ou 2 posições para algo fora do perfil (gênero ou país novo)
  e veja se curtem; é assim que o perfil aprende coisas novas.
- **Embeddings**: some uma dimensão "vibe" (sinopse + temas em vetores) ao `compare` e ao
  perfil (média dos vetores do que curtiu).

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
- **Aprender com vocês**: o `casal-v1` já usa corações, "quero ver" e votos do Match como
  sinais (veja acima). O próximo passo é calibrar os pesos com o que vocês realmente viram
  e amaram, e depois um modelo simples (regressão logística) por pessoa.
- **Filtragem colaborativa**: com várias pessoas usando o app (precisaria de banco de
  dados), "casais parecidos com vocês também curtiram".
- **LLM como juiz/explicador**: reordenar os 20 primeiros e escrever explicações mais
  naturais ("é o meio-termo perfeito entre a melancolia de A e o humor de B").
- **Cache de características**: guardar os detalhes dos filmes num banco (Supabase,
  Vercel KV/Upstash) para cruzar sem bater tantas vezes no TMDB.
