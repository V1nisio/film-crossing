/**
 * Testa a API da sala do casal com dois "celulares" de mentira, contra um servidor rodando.
 *
 *   npm run dev            (ou npm run build && npm start)
 *   npm run testar:sala                       → http://localhost:3000
 *   npm run testar:sala -- https://seu-site.vercel.app
 *
 * Cria salas de teste e apaga no final.
 */
import { formatRoomCode, isRoomCode, newRoomCode } from '../src/lib/sync/code'
import { applyOp, emptyDoc } from '../src/lib/sync/ops'
import { WISHLIST_ID, type CoupleDoc, type MovieSnap, type Op } from '../src/lib/sync/types'

const BASE = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '')

let passed = 0
const failures: string[] = []
function check(name: string, cond: unknown, detail?: unknown) {
  if (cond) passed++
  else {
    failures.push(name)
    console.log(`  ✗ ${name}${detail === undefined ? '' : ` → ${JSON.stringify(detail).slice(0, 300)}`}`)
  }
}

interface Res {
  status: number
  body: { v?: number; doc?: CoupleDoc; codigo?: string; error?: string; off?: boolean; missing?: boolean; deleted?: boolean; exists?: boolean }
  headers: Headers
}

async function call(path: string, init?: { method?: string; body?: unknown; raw?: string }): Promise<Res> {
  const res = await fetch(`${BASE}${path}`, {
    method: init?.method ?? (init?.body !== undefined || init?.raw !== undefined ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json' },
    body: init?.raw ?? (init?.body === undefined ? undefined : JSON.stringify(init.body)),
    cache: 'no-store',
  })
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Res['body'], headers: res.headers }
}

const movie = (id: number, title = `Filme ${id}`): MovieSnap => ({ id, source: 'demo', title, year: 2010, posterPath: null, genreIds: [18], rating: 7 })
const wishIds = (doc?: CoupleDoc) => (doc?.lists.find((l) => l.id === WISHLIST_ID)?.items ?? []).map((i) => i.id).sort((a, b) => a - b)

async function main() {
  console.log(`Testando a sala em ${BASE}\n`)
  const created: string[] = []

  // Celular da Evinha (a) já tinha um filme salvo antes de criar a sala.
  const docA = applyOp(emptyDoc(), { t: 'add', list: WISHLIST_ID, movie: movie(1, 'Vidas Passadas'), wants: ['a'], by: 'a' })
  const create = await call('/api/sala', { body: { doc: docA, who: 'a' } })
  if (create.status === 503 && create.body.off) {
    console.log('A sincronização está desligada neste servidor (Vercel sem Upstash). Nada para testar.')
    process.exit(2)
  }
  check('cria a sala (201)', create.status === 201, create)
  const code = create.body.codigo ?? ''
  created.push(code)
  check('código válido', isRoomCode(code), code)
  check('versão 1', create.body.v === 1)
  check('Evinha marcada como dentro', typeof create.body.doc?.joined.a === 'number')
  check('filme do celular foi junto', wishIds(create.body.doc).join() === '1')
  check('resposta sem cache', (create.headers.get('cache-control') ?? '').includes('no-store'))

  const same = await call(`/api/sala/${code}?v=1`)
  check('nada mudou: só a versão, sem documento', same.status === 200 && same.body.v === 1 && same.body.doc === undefined, same.body)
  check('GET sem cache', (same.headers.get('cache-control') ?? '').includes('no-store'))

  const pretty = await call(`/api/sala/${formatRoomCode(code).toUpperCase()}?v=0`)
  check('aceita o código com traços e maiúsculas', pretty.status === 200 && pretty.body.doc !== undefined)

  // Celular do Vini (b) entra, levando a lista dele.
  const docB = applyOp(emptyDoc(), { t: 'add', list: WISHLIST_ID, movie: movie(2, 'Interestelar'), wants: ['b'], by: 'b' })
  const join = await call(`/api/sala/${code}`, {
    body: { ops: [{ t: 'merge', doc: docB, by: 'b' }, { t: 'join', who: 'b', by: 'b' }] satisfies Op[] },
  })
  check('Vini entra (200)', join.status === 200, join.body)
  check('versão 2', join.body.v === 2)
  check('listas juntadas', wishIds(join.body.doc).join() === '1,2', wishIds(join.body.doc))
  check('os dois dentro', Boolean(join.body.doc?.joined.a && join.body.doc?.joined.b))

  const seenByA = await call(`/api/sala/${code}?v=1`)
  check('celular da Evinha recebe a novidade', seenByA.body.v === 2 && wishIds(seenByA.body.doc).join() === '1,2')

  // Os dois mexendo ao mesmo tempo: 12 gravações em paralelo.
  const writes = Array.from({ length: 12 }, (_, i) => {
    const who = i % 2 ? 'b' : 'a'
    return call(`/api/sala/${code}`, { body: { ops: [{ t: 'add', list: WISHLIST_ID, movie: movie(100 + i), by: who }] } })
  })
  const results = await Promise.all(writes)
  check('12 gravações simultâneas aceitas', results.every((r) => r.status === 200), results.map((r) => r.status))
  const after = await call(`/api/sala/${code}?v=2`)
  check('versão final = 14 (nenhuma gravação perdida)', after.body.v === 14, after.body.v)
  check('todos os 14 filmes na lista', wishIds(after.body.doc).length === 14, wishIds(after.body.doc))
  const versions = results.map((r) => r.body.v).sort((a, b) => (a ?? 0) - (b ?? 0))
  check('cada gravação ganhou uma versão própria', new Set(versions).size === 12, versions)

  // Coração do outro + nota de cada um.
  const both = await call(`/api/sala/${code}`, {
    body: {
      ops: [
        { t: 'want', list: WISHLIST_ID, key: 'demo:1', who: 'b', on: true, by: 'b' },
        { t: 'seen', movie: movie(2, 'Interestelar'), on: true, by: 'b' },
        { t: 'rate', key: 'demo:2', who: 'b', hearts: 5, by: 'b' },
      ],
    },
  })
  const item1 = both.body.doc?.lists[0].items.find((i) => i.id === 1)
  check('os dois querem "Vidas Passadas"', item1?.wants.join() === 'a,b', item1?.wants)
  check('"Interestelar" foi para Já vimos com nota 5', both.body.doc?.seen[0]?.id === 2 && both.body.doc?.seen[0]?.ratings.b === 5)
  check('histórico conta as novidades', (both.body.doc?.activity ?? []).some((a) => a.text.includes('Vini deu 5 corações')))

  // Entradas ruins.
  const junk = await call(`/api/sala/${code}`, { body: { ops: [{ t: 'xyz' }, { t: 'add', list: '../../etc' }] } })
  check('mudanças inválidas → 400', junk.status === 400, junk)
  const badJson = await call(`/api/sala/${code}`, { raw: '{isso não é json' })
  check('JSON quebrado → 400', badJson.status === 400, badJson)
  const huge = await call(`/api/sala/${code}`, { raw: JSON.stringify({ ops: [{ t: 'clear', pad: 'x'.repeat(1_100_000) }] }) })
  check('pedido gigante → 413', huge.status === 413, huge.status)
  const badCode = await call('/api/sala/nao-e-codigo?v=0')
  check('código inválido → 400', badCode.status === 400)
  const unknown = await call(`/api/sala/${newRoomCode()}?v=0`)
  check('sala que não existe → 404', unknown.status === 404 && unknown.body.missing === true)
  const dupCreate = await call('/api/sala', { body: { codigo: code, doc: docA } })
  check('recriar sala que existe → 409', dupCreate.status === 409 && dupCreate.body.exists === true)

  // Recriar uma sala que sumiu (servidor de teste reiniciou) com o mesmo código.
  const lost = newRoomCode()
  const recreate = await call('/api/sala', { body: { codigo: formatRoomCode(lost), doc: after.body.doc } })
  check('recria sala perdida com o mesmo código', recreate.status === 201 && recreate.body.codigo === lost, recreate.status)
  created.push(lost)

  // Apagar: os dois celulares ficam sabendo.
  const del = await call(`/api/sala/${code}`, { method: 'DELETE' })
  check('apaga a sala', del.status === 200)
  const gone = await call(`/api/sala/${code}?v=14`)
  check('GET depois de apagar → 410', gone.status === 410 && gone.body.deleted === true)
  const write = await call(`/api/sala/${code}`, { body: { ops: [{ t: 'clear' }] } })
  check('gravar depois de apagar → 410', write.status === 410)
  const revive = await call('/api/sala', { body: { codigo: code, doc: docA } })
  check('não dá para recriar sala apagada (lápide)', revive.status === 409)

  for (const c of created.slice(1)) await call(`/api/sala/${c}`, { method: 'DELETE' })

  const total = passed + failures.length
  console.log(`\n${failures.length ? '❌' : '✅'} ${passed}/${total} verificações passaram`)
  if (failures.length) {
    console.log(`Falharam: ${failures.join(' · ')}`)
    process.exit(1)
  }
}

main().catch((err) => {
  console.error(`Não deu para falar com ${BASE}:`, err instanceof Error ? err.message : err)
  process.exit(1)
})
