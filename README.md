# 🍿💕 Pipoca a Dois

Protótipo de app para **casais descobrirem o que assistir juntos**: cruza o gosto dos
dois, filtra pelos streamings que vocês têm e explica cada recomendação.

| Tela | O que faz |
| --- | --- |
| **Início** | Atalhos, "Feito pra vocês" (cruza os favoritos da lista), em alta, climas e "volta ao mundo" por país |
| **Cruzar** (`/cruzar`) | Escolham 2 filmes → o algoritmo mistura gênero, temas, estilo, época e origem e acha filmes que agradem **os dois**. Mostra o "DNA do casal", o nome do *ship*, % de compatibilidade com cada filme, os motivos e o cálculo |
| **Parecidos** (`/parecidos`) | Um filme de referência → filmes com a mesma vibe, explicando o porquê |
| **Explorar** (`/explorar`) | Filtros por streaming, gênero (incluir/excluir), tema, país, época, nota, duração, idioma e "joias escondidas" — tudo na URL, dá pra compartilhar |
| **Categorias** (`/categorias`) | 15 "climas" de date (pra chorar abraçadinhos, suspense pra segurar a mão, amor pelo mundo…) + gêneros |
| **Me ajuda** (`/assistente`) | 4 perguntas (vibe, tempo, época, origem) → sugestões + **roleta** pra decidir |
| **Match** (`/match`) | Estilo app de namoro: cada um vota nos mesmos filmes no celular, sem espiar. Mostra os matches e sugere cruzar o favorito de cada um |
| **Nossa lista** (`/lista`) | "Queremos ver" e "Já vimos" (com nota em corações), roleta, cruzar 2 da lista e **enviar a lista por link** para o outro celular |
| **Filme** (`/filme/[id]`) | Sinopse, tags, ano, país, idioma, nota, elenco, trailer, onde assistir e recomendações |
| **Ajustes** (`/ajustes`) | Streamings do casal, preferências, nomes e como ligar os dados reais |

Feito com Next.js 16 (App Router + Cache Components), React 19, TypeScript e Tailwind CSS 4.
Os dados de filmes vêm do [TMDB](https://www.themoviedb.org) e os de streaming da
[JustWatch](https://www.justwatch.com) (via TMDB).

---

## 1. Rodando no computador

Requisitos: **Node.js 20.9 ou mais novo**.

```bash
npm install
npm run dev
```

Abra <http://localhost:3000>. Sem configurar nada, o app abre no **modo demonstração**:
um catálogo de exemplo com ~70 filmes, sem pôsteres e com streamings fictícios — dá pra
testar todas as telas e o algoritmo.

## 2. Ligando os dados reais (TMDB) — grátis

1. Crie uma conta em <https://www.themoviedb.org/signup>.
2. Vá em **Configurações → API** (<https://www.themoviedb.org/settings/api>), peça uma
   chave do tipo **Developer / uso pessoal** e copie o **"Token de leitura da API"**
   (um texto longo que começa com `eyJ`).
3. Copie `.env.example` para `.env.local` e cole o token:
   ```env
   TMDB_ACCESS_TOKEN=eyJhbGciOi...
   ```
4. Reinicie o `npm run dev`. A faixa amarela de "modo demonstração" some.

Outras variáveis (opcionais): `TMDB_REGION` (padrão `BR`), `TMDB_LANGUAGE` (padrão
`pt-BR`) e `RECOMMENDER_ENGINE` (padrão `heuristico-v0`).

## 3. Publicando na Vercel

1. Coloque o projeto num repositório do GitHub (`git init`, commit e push).
2. Em <https://vercel.com/new>, importe o repositório (a Vercel detecta o Next.js sozinha).
3. Em **Environment Variables**, adicione `TMDB_ACCESS_TOKEN` (e, se quiser, as opcionais).
4. **Deploy**. A cada push, um novo deploy é feito.

Pelo terminal também dá: `npx vercel`, depois `npx vercel env add TMDB_ACCESS_TOKEN` e
`npx vercel --prod`.

> Outras hospedagens que rodam Next.js: Netlify, Render, Railway ou Cloudflare (via OpenNext).
> O app não precisa de banco de dados.

## 4. Scripts

| Comando | Para quê |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build de produção / rodar o build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Checagem de tipos |
| `npm run testar -- "Filme A" "Filme B"` | Testa o algoritmo no terminal (catálogo demo). Veja `--catalogo`, `--pesos`, `--limite` |

## 5. Como o código está organizado

```
src/
├── app/                 páginas (App Router) e API (app/api/*)
├── components/          interface (cross/, explore/, match/, list/, movie/, layout/…)
├── data/                gêneros, países, climas, perguntas do assistente, catálogo demo
└── lib/
    ├── engine/          🧠 ALGORITMO de recomendação (leia o README de lá)
    ├── sources/         fontes de dados: tmdb.ts (real) e demo.ts (exemplo)
    ├── i18n/            tradução e classificação das tags do TMDB
    ├── client/          estado no navegador (lista, streamings, preferências)
    ├── filters.ts       filtros do Explorar ⇄ parâmetros de URL
    └── types.ts         tipos do domínio (Movie, MovieDetails, ScoredMovie…)
```

A interface **nunca** fala com o TMDB direto: tudo passa pela API interna
(`/api/*`), que usa uma **fonte de dados** (`MovieSource`) e um **algoritmo**
(`RecommendationEngine`). Dá pra trocar qualquer um dos dois sem mexer nas telas.

### API interna

| Rota | Exemplo |
| --- | --- |
| `GET /api/buscar` | `?q=amelie&ano=2001` |
| `GET /api/filme/[id]` | detalhes completos |
| `GET /api/descobrir` | `?generos=10749,35&paises=KR&de=2000&nota=7&streamings=8&ordem=avaliacao&pagina=2` |
| `GET /api/cruzar` | `?ids=157336,122906&balanco=0.5&streamings=8,119&excluir=1,2&pesos=tags:0.5` |
| `GET /api/parecidos` | `?id=313369&limite=12` |
| `GET /api/assistente` | `?vibe=romance&tempo=curto&epoca=recente&origem=mundo&seed=7` |
| `GET /api/streamings` · `/api/tendencias` · `/api/tags?q=` · `/api/status` | |

## 6. Criando o seu próprio algoritmo

O algoritmo atual (`heuristico-v0`) é explicável e fácil de mexer: soma ponderada de
semelhanças (gênero, temas, estilo, época, origem, duração) + sinais do TMDB, e cruza os
dois filmes com **média geométrica** (só sobe quem agrada os dois lados).

- Ajuste pesos ao vivo no **Laboratório** (telas Cruzar e Parecidos) e veja o
  **"Ver cálculo"** de cada resultado.
- Para escrever um algoritmo novo, siga o passo a passo em
  [`src/lib/engine/README.md`](src/lib/engine/README.md) — é implementar uma interface
  e registrar; dá pra testar com `?motor=seu-id` sem afetar o padrão.

## 7. Limitações e como contornar

| Limitação | Por quê | Como contornar |
| --- | --- | --- |
| Sem chave, só o **modo demo** (catálogo pequeno, sem pôsteres, streamings fictícios) | Os dados reais vêm do TMDB | Criar a chave grátis (seção 2) |
| **Uso não comercial** e **atribuição obrigatória** | Termos do TMDB e da JustWatch | O rodapé já mostra os avisos. Se for divulgar o app, adicione também o logo oficial do TMDB (página de marca deles). Uso comercial exige licença do TMDB |
| **Tags em inglês** | As keywords do TMDB só existem em inglês | `src/lib/i18n/keywords-pt.ts` traduz as mais comuns e a busca de temas aceita português e inglês. Para traduzir mais, é só ampliar o dicionário |
| **Sinopse em português pode faltar** | Nem todo filme tem tradução no TMDB | O app usa a sinopse em inglês como reserva |
| **Onde assistir pode atrasar** e não abre direto no app do streaming | Dados da JustWatch via TMDB são atualizados periodicamente e não trazem *deep links* | Link "Ver todas as opções" (TMDB/JustWatch). Para links diretos, só com API paga da JustWatch |
| **A lista fica só neste navegador** | Não há login nem banco de dados | Botão **"Enviar lista pro amor"** (gera um link que junta as listas no outro celular). Para sincronizar de verdade: login + banco (Supabase/Firebase) ou um "código do casal" no Vercel KV/Upstash |
| **Match é no mesmo celular** | Votar em dois celulares ao mesmo tempo exige tempo real | Hoje é "passa o celular". Evolução: sala com código + Supabase Realtime, Ably, Pusher ou PartyKit |
| **"Estilo" é aproximado** | O algoritmo não assiste ao filme: usa tags, diretor, franquia, época e país | Embeddings de sinopse/temas ou um LLM para reordenar (ideias no README do algoritmo) |
| **Primeiro cruzamento leva alguns segundos** | Um cruzamento detalha ~44 filmes (~50–60 chamadas ao TMDB) | As respostas ficam em cache (`'use cache'`), então repetir é rápido. Há *retry* automático se o TMDB pedir calma (erro 429) |
| **Limites da Vercel (plano Hobby)** | Funções têm tempo máximo e o plano é para uso pessoal | As rotas pesadas pedem até 30 s (`maxDuration`). O cache é por instância e pode ser recomputado após um deploy |
| **Sem filtro de classificação indicativa** | Não implementado no protótipo | O TMDB tem `certification` por país; dá pra virar mais um filtro do Explorar |
| **Catálogo demo é aproximado** | Dados escritos à mão para testes | Usar a chave do TMDB para dados reais |

## 8. Próximos passos sugeridos

- [ ] Login simples (link mágico por e-mail) + lista sincronizada entre os dois celulares
- [ ] Match em tempo real, cada um no seu celular
- [ ] Algoritmo v1 com embeddings de sinopse e aprendizado a partir das notas do casal
- [ ] Notificação "chegou no seu streaming" para filmes da lista
- [ ] Filtro de classificação indicativa e de "filme leve" (sem gatilhos)
- [ ] PWA completo (já dá pra "Adicionar à tela inicial"; falta funcionar offline)

---

Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.
Dados de "onde assistir" fornecidos pela JustWatch.
