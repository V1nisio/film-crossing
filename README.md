# 🍿💕 Film Crossing

App para **casais decidirem o que assistir juntos** (feito para Evinha e Vini). Ele:

- cruza o gosto dos dois;
- filtra pelos streamings que vocês têm;
- explica cada recomendação;
- mantém as **listas do casal sincronizadas ao vivo** entre os dois celulares.

| Tela | O que faz |
| --- | --- |
| **Início** | Atalhos, **"Feito pra vocês"** (recomendações do algoritmo do casal), filmes em alta, climas e uma "volta ao mundo" por país. |
| **Pra vocês** (`/para-voces`) | O **algoritmo de vocês dois**. Mostra o retrato de gosto de cada um (o que curte e o que evita), o que os dois curtem e recomendações com a compatibilidade **de cada pessoa**, além do porquê de cada uma. |
| **Cruzar** (`/cruzar`) | Escolham 2 filmes e o algoritmo mistura gênero, temas, estilo, época e origem para achar filmes que agradem **os dois**. Mostra o "DNA do casal", a % de compatibilidade, os motivos e o cálculo. |
| **Parecidos** (`/parecidos`) | A partir de um filme de referência, acha filmes com a mesma vibe e explica o porquê. |
| **Explorar** (`/explorar`) | Filtros por streaming, gênero, tema, país, época, nota, duração, idioma e "joias escondidas". Tudo fica na URL, então dá para compartilhar. |
| **Categorias** (`/categorias`) | 15 "climas" de date (pra chorar abraçadinhos, suspense pra segurar a mão…) e os gêneros. |
| **Me ajuda** (`/assistente`) | 4 perguntas que levam a sugestões e a uma **roleta** para decidir. |
| **Match** (`/match`) | Cada um vota nos mesmos filmes sem espiar e o app mostra os matches. Os votos ensinam o algoritmo do casal. |
| **Nossa lista** (`/lista`) | Listas do casal: **"Queremos ver"** (cada um marca o seu ♥ e o app mostra 💞 quando os dois querem), **playlists temáticas** e **"Já vimos"** com a nota em corações **de cada um**. Tem também roleta, histórico e a opção de cruzar 2 filmes da lista. |
| **Conectar** (`/conectar`) | Convite para o outro celular entrar na **sala do casal**. |
| **Filme** (`/filme/[id]`) | Sinopse, tags, ano, país, idioma, nota, elenco, trailer, onde assistir e recomendações. |
| **Ajustes** (`/ajustes`) | Streamings (padrão: Netflix, Disney+ e Prime Video), preferências, nomes, "quem usa este aparelho", a sala do casal e como ligar os dados reais. |

Feito com Next.js 16 (App Router + Cache Components), React 19, TypeScript e Tailwind CSS 4.
Os dados de filmes vêm do [TMDB](https://www.themoviedb.org) e os de streaming da
[JustWatch](https://www.justwatch.com), via TMDB. **Tudo funciona sem pagar nada.**

---

## 1. Rodando no computador

Requisito: **Node.js 20.9 ou mais novo**.

```bash
npm install
npm run dev
```

Abra <http://localhost:3000>. Sem configurar nada, o app abre no **modo demonstração**: um catálogo de exemplo com ~70 filmes, sem pôsteres e com streamings fictícios. Dá para testar todas as telas, o algoritmo e a sala do casal (abrindo dois navegadores).

## 2. Ligando os filmes reais (TMDB): grátis

A chave do TMDB é **gratuita** para uso pessoal e não comercial. Não pede cartão.

1. Crie uma conta em <https://www.themoviedb.org/signup> e confirme o e-mail.
2. Abra **Configurações → API** (<https://www.themoviedb.org/settings/api>) e peça uma chave do tipo **Developer**. No formulário, diga que é um app pessoal, sem fins comerciais.
3. Copie o **"Token de leitura da API"**, um texto longo que começa com `eyJ`.
4. Copie `.env.example` para `.env.local` e cole o token:
   ```env
   TMDB_ACCESS_TOKEN=eyJhbGciOi...
   ```
5. Reinicie o `npm run dev`. A faixa amarela de "modo demonstração" some.

## 3. Publicando na Vercel (grátis, plano Hobby)

1. Em <https://vercel.com/new>, entre com o GitHub e importe o repositório `film-crossing`. A Vercel detecta o Next.js sozinha.
2. Em **Environment Variables**, adicione `TMDB_ACCESS_TOKEN` com o token do passo 2.
3. Clique em **Deploy**. A cada `git push`, sai um deploy novo automaticamente.

## 4. Sala do casal: as listas ao vivo nos dois celulares

As listas, os corações, as notas e os votos ficam iguais nos dois celulares. O que um adiciona aparece no outro **em ~2 segundos**, com um aviso ("Vini adicionou “Vidas Passadas” em 💌 Queremos ver").

Funciona até sem internet: a mudança aparece na hora no próprio celular e é enviada quando a conexão volta.

### Ligando na Vercel (uma vez só, grátis)

1. No projeto da Vercel, abra a aba **Storage** e clique em **Create Database**. Escolha **Upstash for Redis**, plano **Free**.
2. Conecte o banco ao projeto. A Vercel cria sozinha as variáveis `KV_REST_API_URL` e `KV_REST_API_TOKEN`.
3. Em **Deployments**, abra o último deploy e use **… → Redeploy**. Pronto.

Sem esse banco, a sala fica desligada no site (a tela de Ajustes mostra o passo a passo) e o resto do app funciona normalmente. Nesse caso, ainda dá para mandar a lista por link. No computador (`npm run dev`), a sala funciona sem banco, na memória, para testes.

### Conectando os celulares

1. No celular da Evinha, abra **Nossa lista** e toque em **Conectar**. Escolha **Sou Evinha** e toque em **Criar a sala de vocês**.
2. Toque em **Enviar convite** (ou WhatsApp, ou Copiar link) e mande para o Vini.
3. No celular do Vini, abra o link, escolha **Sou Vini** e toque em **Entrar na sala**. O que cada um já tinha salvo entra junto, sem duplicar.

Também dá para digitar o código da sala (ex.: `abcd-efgh-jkmn`) em **Nossa lista → Tenho um código**.

### Instalando como app

- **Android (Chrome):** menu ⋮ → **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone (Safari):** botão Compartilhar → **Adicionar à Tela de Início**.

O app abre em tela cheia, com ícone próprio.

### Custo

É zero. O plano grátis do Upstash tem uma cota mensal de comandos (hoje, 500 mil; confiram em <https://upstash.com/pricing/redis>). O app foi feito para gastar pouco:

- Enquanto o app está aberto, ele pergunta "mudou algo?" a cada 2 s logo depois de uma mudança, a cada 5 s com a sala calma e a cada 10 s quando ela está parada.
- Cada pergunta sem novidade custa **1 comando**.
- As perguntas param quando o app está em segundo plano ou fica 10 min sem ninguém mexer. Tocar na tela retoma na hora.
- Dois celulares usando ~1 h por dia gastam algo como 40 a 80 mil comandos por mês.

## 5. O algoritmo próprio

Há dois algoritmos, ambos explicáveis e fáceis de ajustar:

- **`heuristico-v0`** (Cruzar, Parecidos, Me ajuda):
  - Faz uma soma ponderada de semelhanças: gênero, temas, estilo, época, origem e duração, mais sinais do TMDB.
  - Cruza os dois filmes com **média geométrica**, então só sobe o que agrada aos dois lados.
- **`casal-v1`** (Feito pra vocês):
  - **Aprende o gosto de cada pessoa** com:
    - as notas em corações (5♥ = adorou … 1♥ = não curtiu, que ensina o que evitar);
    - o coração de "quero ver";
    - os votos do Match.
  - Monta um retrato de cada um e procura filmes que agradem **aos dois**: um filme que só um amaria fica atrás de um que os dois gostariam.

Para mexer:

- Ajuste os pesos ao vivo no **Laboratório** (telas Cruzar e Parecidos) e veja o "Ver cálculo".
- Teste no terminal (catálogo demo, sem chave):
  ```bash
  npm run testar -- "Interestelar" "Questão de Tempo"
  npm run testar -- --casal "a=Vidas Passadas:5,Antes do Amanhecer:4,Titanic:1" "b=Interestelar:5,A Origem:4" --nomes Evinha,Vini
  ```
- Para criar outro algoritmo, siga [`src/lib/engine/README.md`](src/lib/engine/README.md). É só implementar uma interface e registrar. Dá para testar com `?motor=seu-id` sem afetar o padrão.

## 6. Scripts e testes

| Comando | Para quê |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` e `npm start` | Gerar e rodar o build de produção |
| `npm run lint` e `npm run typecheck` | ESLint e checagem de tipos |
| `npm run testar -- …` | Testar os algoritmos no terminal (veja acima) |
| `npm run testar:sync` | Testar as operações das listas do casal (juntar listas, corações, notas, validação, dois celulares ao mesmo tempo) |
| `npm run testar:sala` | Testar a API da sala com dois "celulares" contra um servidor rodando. Aceita outro endereço: `npm run testar:sala -- https://seu-site.vercel.app` |

## 7. Como o código está organizado

```
src/
├── app/                 páginas (App Router) e API (app/api/*)
│   ├── api/sala/        sala do casal: criar, consultar, gravar, apagar
│   └── api/para-voces/  recomendações do algoritmo do casal
├── components/          interface (sync/, list/, foryou/, match/, movie/, layout/…)
├── data/                gêneros, países, climas, perguntas do assistente, catálogo demo
└── lib/
    ├── engine/          🧠 algoritmos de recomendação (leiam o README de lá)
    ├── sources/         fontes de dados: tmdb.ts (real) e demo.ts (exemplo)
    ├── sync/            sala do casal: operações (puras, usadas no navegador e no servidor),
    │                    validação, código da sala e armazenamento (Upstash ou memória)
    ├── client/          estado no navegador: couple.ts (listas + sincronização), streamings, preferências
    ├── i18n/            tradução e classificação das tags do TMDB
    └── types.ts         tipos do domínio
```

A interface **nunca** fala direto com o TMDB nem com o banco: tudo passa pela API interna (`/api/*`).

- A recomendação usa uma **fonte de dados** (`MovieSource`) e um **algoritmo** (`RecommendationEngine`), e dá para trocar qualquer um dos dois sem mexer nas telas.
- Cada mudança nas listas é uma operação pequena ("Vini quer ver X"):
  - é aplicada na hora no celular;
  - vai para o servidor, que grava com compare-and-set e tenta de novo se os dois mexerem ao mesmo tempo;
  - os celulares reaplicam por cima da versão oficial as mudanças ainda não confirmadas, então ninguém perde o que fez.

### API interna

| Rota | Exemplo |
| --- | --- |
| `GET /api/buscar` | `?q=amelie&ano=2001` |
| `GET /api/filme/[id]` | detalhes completos |
| `GET /api/descobrir` | `?generos=10749,35&paises=KR&de=2000&nota=7&streamings=8&ordem=avaliacao&pagina=2` |
| `GET /api/cruzar` | `?ids=157336,122906&balanco=0.5&streamings=8,119&excluir=1,2&pesos=tags:0.5` |
| `GET /api/parecidos` | `?id=313369&limite=12` |
| `GET /api/para-voces` | `?a=550:1,13:0.7&b=680:-0.9&nomes=Evinha,Vini&streamings=8,119&limite=18`. O `a`/`b` trazem o gosto de cada um: `id:peso`, com o peso de -1 a 1. |
| `POST /api/sala` | cria a sala: `{ doc, who }` → `{ codigo, v, doc }` |
| `GET /api/sala/[codigo]` | `?v=12` → `{ v }` se nada mudou ou `{ v, doc }` se mudou |
| `POST /api/sala/[codigo]` | `{ ops: [...] }` aplica mudanças |
| `DELETE /api/sala/[codigo]` | apaga a sala |
| `GET /api/assistente`, `/api/streamings`, `/api/tendencias`, `/api/tags?q=`, `/api/status` | |

## 8. Limitações e como contornar

| Limitação | Por quê | Como contornar |
| --- | --- | --- |
| Sem chave, só o **modo demo** | Os dados reais vêm do TMDB | Criar a chave grátis (seção 2) |
| **Uso não comercial** e **atribuição obrigatória** | Termos do TMDB e da JustWatch | O rodapé já mostra os avisos. Uso comercial exigiria licença do TMDB. |
| A sincronização é "quase" tempo real (~2 s), não instantânea | A Vercel grátis não mantém conexões abertas (websockets); o app pergunta ao servidor de tempos em tempos, de forma econômica | Para algo instantâneo: um serviço de websockets (Ably, Pusher, PartyKit) avisando o celular, mantendo a mesma API |
| **Quem tem o link da sala entra nela** | Não há login: o código de 12 caracteres (impossível de adivinhar) é a "chave" | Não postem o link em público. Se vazar: **Ajustes → Apagar a sala** e criem outra (as listas continuam nos celulares) |
| A sala some após **2 anos sem uso** | Limpeza automática do banco grátis | Qualquer mudança renova o prazo. Os celulares guardam uma cópia e recriam a sala se ela sumir. |
| O **Match** é no mesmo celular | Os votos de cada um são secretos e o jogo é rápido | "Passa o celular". Evolução possível: Match na sala do casal, cada um no seu celular |
| **Tags em inglês** | As keywords do TMDB só existem em inglês | `src/lib/i18n/keywords-pt.ts` traduz as mais comuns. Basta ampliar o dicionário. |
| **Sinopse em português pode faltar** | Nem todo filme tem tradução no TMDB | O app usa a sinopse em inglês como reserva |
| **"Onde assistir" pode atrasar** e não abre direto no app do streaming | Os dados da JustWatch via TMDB são periódicos e não trazem links diretos | Link "Ver todas as opções" (TMDB/JustWatch) |
| As **primeiras recomendações levam alguns segundos** | O algoritmo do casal consulta ~80–100 filmes no TMDB | As respostas ficam em cache (`'use cache'`), então repetir é rápido. Há nova tentativa automática se o TMDB pedir calma. |
| "Estilo" é aproximado | O algoritmo não assiste ao filme: usa tags, direção, franquia, época e país | Embeddings de sinopse ou um LLM para reordenar (ideias no README do algoritmo) |

## 9. Próximos passos sugeridos

- [ ] Match na sala do casal, cada um no seu celular
- [ ] Notificação "chegou no seu streaming" para filmes da lista
- [ ] Algoritmo que aprende com acertos e erros (o que vocês viram e deram nota depois)
- [ ] Filtro de classificação indicativa e de "filme leve"
- [ ] Funcionar 100% offline (service worker)

---

Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB. Dados de "onde assistir" fornecidos pela JustWatch.
