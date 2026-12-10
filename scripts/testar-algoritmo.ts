/**
 * Testa o algoritmo de recomendação direto no terminal, usando o catálogo de
 * demonstração (não precisa de chave do TMDB nem do servidor rodando).
 *
 *   npm run testar -- "Interestelar" "Questão de Tempo"      → cruzamento
 *   npm run testar -- "La La Land"                            → parecidos
 *   npm run testar -- "Parasita" "Corra!" --pesos tags:0.5,genres:0.2 --limite 5
 *   npm run testar -- --catalogo                              → lista os filmes da demo
 *
 *   Algoritmo do casal (casal-v1), com o gosto de cada pessoa:
 *   npm run testar -- --casal "a=Vidas Passadas:5,Antes do Amanhecer:4,Titanic:1" "b=Interestelar:5,A Origem:4" --nomes Evinha,Vini
 *     nota 1–5 = corações · :quero = "quero ver" · :lista = item da lista · :like / :dislike = votos do Match
 *     :0.7 / :-0.9 = peso direto (-1 a 1) · sem nota = 5 corações
 *     opções: --limite 8 · --streamings 8,119 · --pesos tags:0.5 · --motor casal-v1
 *
 * Ótimo para iterar no seu próprio algoritmo: mude o código/pesos e rode de novo.
 */
import { getCoupleEngine, getEngine } from '../src/lib/engine'
import { parseWeights } from '../src/lib/engine/weights'
import { demoSource } from '../src/lib/sources/demo'
import type { BlendResult, CoupleScored, MovieDetails, ScoredMovie, TasteChip, TasteSignal, Who } from '../src/lib/types'

const C = {
  dim: (s: string) => `\x1b[2m${s}\x1b[0m`,
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
  pink: (s: string) => `\x1b[38;5;205m${s}\x1b[0m`,
  lilac: (s: string) => `\x1b[38;5;147m${s}\x1b[0m`,
  gold: (s: string) => `\x1b[38;5;222m${s}\x1b[0m`,
}

function parseArgs(argv: string[]) {
  const titles: string[] = []
  const flags: Record<string, string | true> = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const next = argv[i + 1]
      if (next && !next.startsWith('--')) {
        flags[a.slice(2)] = next
        i++
      } else flags[a.slice(2)] = true
    } else titles.push(a)
  }
  return { titles, flags }
}

async function findRef(title: string): Promise<MovieDetails> {
  const [first] = await demoSource.search(title)
  if (!first) throw new Error(`Filme não encontrado no catálogo demo: "${title}". Use --catalogo para ver a lista.`)
  const details = await demoSource.getMovie(first.id, { full: true })
  if (!details) throw new Error(`Sem detalhes para "${title}"`)
  return details
}

function side(i: number, text: string) {
  return i === 0 ? C.pink(text) : i === 1 ? C.lilac(text) : C.gold(text)
}

function printResult(r: ScoredMovie, rank: number, refs: MovieDetails[]) {
  const m = r.movie
  console.log(`\n${C.bold(`${String(rank).padStart(2)}. ${m.title}`)} ${C.dim(`(${m.year ?? '?'})`)}  ${C.gold(`${r.match}%`)}  ${C.dim(`score ${r.score.toFixed(3)} · qualidade ${r.quality.toFixed(2)}`)}`)
  console.log(`    ${r.summary}`)
  if (refs.length > 1) {
    console.log(`    ${r.perRef.map((p, i) => side(i, `${refs[i].title}: ${p.match}%`)).join('   ')}`)
  }
  const reasons = r.reasons.map((x) => (x.side === 'all' ? C.gold(x.label) : side(Number(x.side), x.label)))
  console.log(`    ${C.dim('motivos:')} ${reasons.join(C.dim(' · '))}`)
  for (const [i, p] of r.perRef.entries()) {
    const parts = Object.entries(p.parts)
      .map(([k, v]) => `${k} ${v.toFixed(2)}`)
      .join('  ')
    console.log(`    ${C.dim(`vs ${refs[i].title}: ${parts}`)}`)
  }
}


/* ------------------------------ Modo --casal ------------------------------ */

/** Pesos que o app manda para cada tipo de sinal. */
const HEARTS: Record<string, number> = { '5': 1, '4': 0.7, '3': 0.2, '2': -0.5, '1': -0.9 }
const TOKENS: Record<string, number> = { quero: 0.4, lista: 0.25, like: 0.3, dislike: -0.35 }

function weightOf(token: string | undefined): number | null {
  if (token === undefined) return 1
  const t = token.trim().toLowerCase()
  if (t in HEARTS) return HEARTS[t]
  if (t in TOKENS) return TOKENS[t]
  if (!/^-?\d*[.,]\d+$/.test(t)) return null
  const n = Number.parseFloat(t.replace(',', '.'))
  return Number.isFinite(n) && n !== 0 && Math.abs(n) <= 1 ? n : null
}

async function parsePerson(spec: string): Promise<{ who: Who; signals: TasteSignal[]; labels: string[] }> {
  const m = /^\s*([ab])\s*=(.*)$/i.exec(spec)
  if (!m) throw new Error(`Use o formato a=Filme:5,Outro:quero (recebi "${spec}")`)
  const who = m[1].toLowerCase() as Who
  const signals: TasteSignal[] = []
  const labels: string[] = []
  for (const item of m[2].split(',').map((x) => x.trim()).filter(Boolean)) {
    // O título pode ter ":" ("Viva: A Vida é uma Festa:5"): a nota é o que vem depois do ÚLTIMO ":".
    const idx = item.lastIndexOf(':')
    const token = idx > 0 && weightOf(item.slice(idx + 1)) !== null ? item.slice(idx + 1) : undefined
    const title = token === undefined ? item : item.slice(0, idx)
    const w = weightOf(token)!
    const [found] = await demoSource.search(title.trim())
    if (!found) throw new Error(`Filme não encontrado no catálogo demo: "${title}". Use --catalogo para ver a lista.`)
    signals.push({ id: found.id, w })
    labels.push(`${found.title} (${w > 0 ? '+' : ''}${w})`)
  }
  return { who, signals, labels }
}

const chips = (list: TasteChip[]) => list.map((c) => `${c.label} ${c.weight.toFixed(2)}`).join(', ') || '—'

async function runCouple(specs: string[], flags: Record<string, string | true>) {
  const people = await Promise.all(specs.map(parsePerson))
  const tastes: Record<Who, TasteSignal[]> = { a: [], b: [] }
  for (const p of people) tastes[p.who].push(...p.signals)
  const [na, nb] = (typeof flags.nomes === 'string' ? flags.nomes : 'Pessoa 1,Pessoa 2').split(',')
  const names = { a: na?.trim() || 'Pessoa 1', b: nb?.trim() || 'Pessoa 2' }
  const providers = typeof flags.streamings === 'string' ? flags.streamings.split(',').map(Number).filter(Boolean) : []
  const engine = getCoupleEngine(typeof flags.motor === 'string' ? flags.motor : undefined)
  const weights = parseWeights(typeof flags.pesos === 'string' ? flags.pesos : undefined)
  const limit = typeof flags.limite === 'string' ? Number.parseInt(flags.limite, 10) : 8

  console.log(C.dim(`Motor: ${engine.name} · fonte: demo${providers.length ? ` · streamings: ${providers.join(',')}` : ''}${weights ? ` · pesos: ${JSON.stringify(weights)}` : ''}`))
  for (const p of people) console.log(`${side(p.who === 'a' ? 0 : 1, names[p.who])}: ${p.labels.join(', ')}`)

  const r = await engine.couple(demoSource, tastes, { names, providers, onlyProviders: providers.length > 0, weights, limit })

  r.profiles.forEach((p, i) => {
    console.log(`\n${side(i, `Perfil de ${names[p.who]}`)} ${C.dim(`(${p.signals} ${p.signals === 1 ? 'sinal' : 'sinais'})`)}`)
    console.log(`  ${C.dim('curte:')} ${chips(p.likes)}`)
    console.log(`  ${C.dim('não curte:')} ${chips(p.dislikes)}`)
  })
  console.log(`\n${C.gold('Em comum:')} ${chips(r.shared)}`)

  r.results.forEach((x: CoupleScored, i) => {
    const m = x.movie
    const pct = (p: CoupleScored['people'][number]) => `${names[p.who]} ${p.match === null ? '—' : `${p.match}%`}`
    console.log(`\n${C.bold(`${String(i + 1).padStart(2)}. ${m.title}`)} ${C.dim(`(${m.year ?? '?'})`)}  ${C.gold(`casal ${x.match}%`)}  ${side(0, pct(x.people[0]))}  ${side(1, pct(x.people[1]))}  ${C.dim(`score ${x.score.toFixed(3)} · qualidade ${x.quality.toFixed(2)}${x.outsideProviders ? ' · fora dos streamings' : ''}`)}`)
    console.log(`    ${x.summary}`)
    const reasons = x.reasons.map((y) => (y.side === 'all' ? C.gold(y.label) : side(Number(y.side), y.label)))
    console.log(`    ${C.dim('motivos:')} ${reasons.join(C.dim(' · '))}`)
    const because = x.people
      .filter((p) => p.because)
      .map((p) => side(p.who === 'a' ? 0 : 1, `${names[p.who]} ← ${p.because!.title} ${p.because!.liked ? '♥' : '✗'}`))
    if (because.length) console.log(`    ${C.dim('pesou:')} ${because.join(C.dim(' · '))}`)
  })
  const meta = r.meta
  console.log(C.dim(`\n${meta.candidates} candidatos · ${meta.detailed} detalhados · ${meta.ms} ms${meta.coldStart ? ' · partida a frio' : ''}${meta.notice ? ` · aviso: ${meta.notice}` : ''}`))
}

async function main() {
  const { titles, flags } = parseArgs(process.argv.slice(2))

  if (flags.casal) {
    // "--casal a=..." faz o parseArgs guardar a primeira pessoa como valor da flag.
    const specs = [...(typeof flags.casal === 'string' ? [flags.casal] : []), ...titles]
    if (!specs.length) throw new Error('Uso: npm run testar -- --casal "a=Filme:5,Outro:4" "b=Filme:5"')
    await runCouple(specs, flags)
    return
  }

  if (flags.catalogo || !titles.length) {
    const page = await demoSource.discover({ sort: 'popularidade', page: 1 })
    const all = [...page.results]
    for (let p = 2; p <= page.totalPages; p++) all.push(...(await demoSource.discover({ sort: 'popularidade', page: p })).results)
    console.log(C.bold(`Catálogo demo (${all.length} filmes):`))
    console.log(all.map((m) => `  • ${m.title} (${m.year})`).join('\n'))
    if (!titles.length) console.log(`\nUso: npm run testar -- "Filme 1" ["Filme 2"] [--pesos tags:0.4] [--limite 8]`)
    return
  }

  const engine = getEngine(typeof flags.motor === 'string' ? flags.motor : undefined)
  const weights = parseWeights(typeof flags.pesos === 'string' ? flags.pesos : undefined)
  const limit = typeof flags.limite === 'string' ? Number.parseInt(flags.limite, 10) : 8
  const refs = await Promise.all(titles.map(findRef))

  console.log(C.dim(`Motor: ${engine.name} · fonte: demo${weights ? ` · pesos: ${JSON.stringify(weights)}` : ''}`))
  console.log(C.bold(refs.map((r, i) => side(i, `${r.title} (${r.year})`)).join(C.dim('  ×  '))))

  let result: BlendResult | { results: ScoredMovie[]; meta: BlendResult['meta'] }
  if (refs.length === 1) {
    result = await engine.similar(demoSource, refs[0], { weights, limit })
  } else {
    const blend = await engine.blend(demoSource, refs, { weights, limit })
    result = blend
    console.log(`${C.dim('Ship:')} ${C.gold(`#${blend.ship}`)}`)
    console.log(`${C.dim('DNA em comum:')} ${blend.dna.shared.map((d) => d.label).join(', ') || '—'}`)
    blend.dna.perRef.forEach((chips, i) => console.log(`${C.dim(`Só em ${refs[i].title}:`)} ${side(i, chips.map((d) => d.label).join(', ') || '—')}`))
  }

  result.results.forEach((r, i) => printResult(r, i + 1, refs))
  const meta = result.meta
  console.log(C.dim(`\n${meta.candidates} candidatos · ${meta.detailed} detalhados · ${meta.ms} ms${meta.notice ? ` · aviso: ${meta.notice}` : ''}`))
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
