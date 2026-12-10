/**
 * Testa o algoritmo de recomendação direto no terminal, usando o catálogo de
 * demonstração (não precisa de chave do TMDB nem do servidor rodando).
 *
 *   npm run testar -- "Interestelar" "Questão de Tempo"      → cruzamento
 *   npm run testar -- "La La Land"                            → parecidos
 *   npm run testar -- "Parasita" "Corra!" --pesos tags:0.5,genres:0.2 --limite 5
 *   npm run testar -- --catalogo                              → lista os filmes da demo
 *
 * Ótimo para iterar no seu próprio algoritmo: mude o código/pesos e rode de novo.
 */
import { getEngine } from '../src/lib/engine'
import { parseWeights } from '../src/lib/engine/weights'
import { demoSource } from '../src/lib/sources/demo'
import type { BlendResult, MovieDetails, ScoredMovie } from '../src/lib/types'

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

async function main() {
  const { titles, flags } = parseArgs(process.argv.slice(2))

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
