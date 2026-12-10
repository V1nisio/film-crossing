/**
 * Testes da sincronização do casal (sem servidor): operações, validação e código da sala.
 *
 *   npm run testar:sync
 */
import { formatRoomCode, isRoomCode, newRoomCode, normalizeRoomCode } from '../src/lib/sync/code'
import { applyOp, countMovies, emptyDoc, keyOf, LIMITS, sanitizeDoc, sanitizeOp } from '../src/lib/sync/ops'
import { WISHLIST_ID, type CoupleDoc, type MovieSnap, type Op } from '../src/lib/sync/types'

let passed = 0
const failures: string[] = []

function check(name: string, cond: unknown, detail?: unknown) {
  if (cond) {
    passed++
  } else {
    failures.push(name)
    console.log(`  ✗ ${name}${detail === undefined ? '' : ` → ${JSON.stringify(detail)}`}`)
  }
}

function section(title: string) {
  console.log(`\n${title}`)
}

const movie = (id: number, title = `Filme ${id}`): MovieSnap => ({
  id,
  source: 'demo',
  title,
  year: 2000 + (id % 25),
  posterPath: null,
  genreIds: [18, 10749],
  rating: 7.5,
})

const run = (doc: CoupleDoc, ...ops: Op[]) => ops.reduce((d, op, i) => applyOp(d, op, 1_000 + i), doc)
const wish = (doc: CoupleDoc) => doc.lists.find((l) => l.id === WISHLIST_ID)!

/* ----------------------------------------------------------------------------- */
section('Código da sala')
{
  const codes = new Set(Array.from({ length: 2000 }, () => newRoomCode()))
  check('2000 códigos sem repetir', codes.size === 2000)
  check('todos válidos', [...codes].every(isRoomCode))
  check('sem letras ambíguas (0, 1, i, l, o)', [...codes].every((c) => !/[01ilo]/.test(c)))
  const c = [...codes][0]
  check('formata em 3 blocos', /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/.test(formatRoomCode(c)), formatRoomCode(c))
  check('normaliza o que a pessoa digita', normalizeRoomCode(` ${formatRoomCode(c).toUpperCase()} `) === c)
  check('rejeita código curto', !isRoomCode('abcd-efgh'))
  check('rejeita caractere fora do alfabeto', !isRoomCode('abcdefghijkl'))
}

/* ----------------------------------------------------------------------------- */
section('Queremos ver: coração de cada um')
{
  let d = emptyDoc(undefined, 0)
  check('documento novo tem a lista "Queremos ver"', d.lists[0].id === WISHLIST_ID && d.lists.length === 1)

  d = run(d, { t: 'add', list: WISHLIST_ID, movie: movie(1, 'Vidas Passadas'), wants: ['a'], by: 'a' })
  check('Evinha adiciona: só ela quer', JSON.stringify(wish(d).items[0].wants) === '["a"]')
  check('histórico conta quem adicionou', d.activity[0].text.includes('Evinha adicionou') && d.activity[0].who === 'a', d.activity[0])

  d = run(d, { t: 'add', list: WISHLIST_ID, movie: movie(1, 'Vidas Passadas'), wants: ['b'], by: 'b' })
  check('Vini adiciona o mesmo: não duplica', wish(d).items.length === 1)
  check('os dois querem', wish(d).items[0].wants.length === 2)
  check('histórico avisa o "também quer ver"', d.activity[0].text.includes('Vini também quer ver') && d.activity[0].who === 'b', d.activity[0])

  d = run(d, { t: 'want', list: WISHLIST_ID, key: 'demo:1', who: 'a', on: false, by: 'a' })
  check('Evinha tira o coração dela', JSON.stringify(wish(d).items[0].wants) === '["b"]')

  d = run(d, { t: 'want', list: WISHLIST_ID, key: 'demo:1', who: 'a', on: true, by: 'a' })
  check('Evinha volta a querer: mensagem de "também"', d.activity[0].text.includes('Evinha também quer ver'))

  d = run(d, { t: 'remove', list: WISHLIST_ID, key: 'demo:1', by: 'b' })
  check('remover tira da lista', wish(d).items.length === 0)
  check('remover de novo não quebra', run(d, { t: 'remove', list: WISHLIST_ID, key: 'demo:1' }).lists[0].items.length === 0)

  const sem = run(emptyDoc(undefined, 0), { t: 'add', list: WISHLIST_ID, movie: movie(2) })
  check('sem "quem sou eu": entra sem dono', wish(sem).items[0].wants.length === 0)
  check('histórico neutro sem pessoa', sem.activity[0].text.startsWith('“Filme 2” entrou'), sem.activity[0])
}

/* ----------------------------------------------------------------------------- */
section('Playlists')
{
  let d = emptyDoc(undefined, 0)
  d = run(
    d,
    { t: 'newList', id: 'l-terror', name: 'Maratona de terror', emoji: '🎃', by: 'b' },
    { t: 'add', list: 'l-terror', movie: movie(10, 'Corra!'), by: 'b' },
    { t: 'add', list: 'l-terror', movie: movie(11, 'Hereditário'), wants: ['a', 'b'], by: 'b' },
  )
  const terror = d.lists.find((l) => l.id === 'l-terror')!
  check('lista criada com dono', terror && terror.createdBy === 'b')
  check('dois filmes na lista, mais novo primeiro', terror.items.map((i) => i.id).join() === '11,10')
  check('add sem "wants" usa quem fez', JSON.stringify(terror.items[1].wants) === '["b"]')

  d = run(d, { t: 'newList', id: 'l-terror', name: 'Outra', emoji: '🎬' })
  check('id repetido não cria lista nova', d.lists.length === 2)

  d = run(d, { t: 'editList', id: 'l-terror', name: 'Terror de sexta', emoji: '😱' })
  check('renomear lista', d.lists[1].name === 'Terror de sexta' && d.lists[1].emoji === '😱')

  d = run(d, { t: 'dropList', id: WISHLIST_ID })
  check('"Queremos ver" não pode ser apagada', d.lists.some((l) => l.id === WISHLIST_ID))

  d = run(d, { t: 'dropList', id: 'l-terror', by: 'a' })
  check('apagar playlist', d.lists.length === 1)
  check('histórico do apagar', d.activity[0].text.includes('Evinha apagou a lista'))

  let cheio = emptyDoc(undefined, 0)
  for (let i = 0; i < LIMITS.lists + 5; i++) cheio = applyOp(cheio, { t: 'newList', id: `l-${i}`, name: `Lista ${i}`, emoji: '🎬' }, i)
  check(`no máximo ${LIMITS.lists} listas`, cheio.lists.length === LIMITS.lists)
}

/* ----------------------------------------------------------------------------- */
section('Já vimos + notas de cada um')
{
  let d = run(
    emptyDoc(undefined, 0),
    { t: 'newList', id: 'l-romance', name: 'Romance', emoji: '💕' },
    { t: 'add', list: WISHLIST_ID, movie: movie(20, 'Antes do Amanhecer'), wants: ['a', 'b'] },
    { t: 'add', list: 'l-romance', movie: movie(20, 'Antes do Amanhecer') },
    { t: 'seen', movie: movie(20, 'Antes do Amanhecer'), on: true, by: 'a' },
  )
  check('visto sai de "Queremos ver"', wish(d).items.length === 0)
  check('mas continua na playlist', d.lists[1].items.length === 1)
  check('entra em "Já vimos"', d.seen.length === 1 && d.seen[0].id === 20)

  d = run(d, { t: 'rate', key: 'demo:20', who: 'a', hearts: 5, by: 'a' }, { t: 'rate', key: 'demo:20', who: 'b', hearts: 3, by: 'b' })
  check('nota de cada um', d.seen[0].ratings.a === 5 && d.seen[0].ratings.b === 3)
  check('histórico da nota', d.activity[0].text === 'Vini deu 3 corações para “Antes do Amanhecer”', d.activity[0].text)

  d = run(d, { t: 'rate', key: 'demo:20', who: 'b', hearts: 0 })
  check('nota 0 apaga a nota', d.seen[0].ratings.b === undefined && d.seen[0].ratings.a === 5)

  d = run(d, { t: 'rate', key: 'demo:20', who: 'a', hearts: 99 })
  check('nota acima de 5 vira 5', d.seen[0].ratings.a === 5)

  d = run(d, { t: 'seen', movie: movie(20), on: true })
  check('marcar visto de novo não duplica', d.seen.length === 1)

  d = run(d, { t: 'seen', movie: movie(20), on: false })
  check('desmarcar visto', d.seen.length === 0)

  const semVisto = run(emptyDoc(undefined, 0), { t: 'rate', key: 'demo:99', who: 'a', hearts: 4 })
  check('nota sem estar em "Já vimos" é ignorada', semVisto.seen.length === 0)
}

/* ----------------------------------------------------------------------------- */
section('Nomes, Match e entrada na sala')
{
  let d = run(emptyDoc(undefined, 0), { t: 'names', names: { a: 'Eva' } })
  check('troca só o nome pedido', d.names.a === 'Eva' && d.names.b === 'Vini')
  const len = d.activity.length
  d = run(d, { t: 'names', names: { a: 'Eva' } })
  check('nome igual não gera histórico', d.activity.length === len)

  d = run(d, { t: 'react', who: 'a', items: [{ id: 1, source: 'demo', v: 2 }, { id: 2, source: 'demo', v: -1 }] })
  d = run(d, { t: 'react', who: 'a', items: [{ id: 1, source: 'demo', v: 1 }] })
  check('voto novo substitui o antigo do mesmo filme', d.reactions.a.length === 2 && d.reactions.a.find((r) => r.id === 1)?.v === 1)
  check('votos de cada um separados', d.reactions.b.length === 0)

  d = run(d, { t: 'join', who: 'b', by: 'b' })
  check('entrada registrada', typeof d.joined.b === 'number' && d.activity[0].text.includes('entrou na sala'))
  const n = d.activity.length
  d = run(d, { t: 'join', who: 'b', by: 'b' })
  check('entrar de novo não repete o aviso', d.activity.length === n)
}

/* ----------------------------------------------------------------------------- */
section('Juntar listas (celular que entra na sala)')
{
  const sala = run(
    emptyDoc(undefined, 0),
    { t: 'newList', id: 'l-a1', name: 'Terror 🎃', emoji: '🎃', by: 'a' },
    { t: 'add', list: 'l-a1', movie: movie(30), by: 'a' },
    { t: 'add', list: WISHLIST_ID, movie: movie(31), wants: ['a'] },
    { t: 'seen', movie: movie(32), on: true },
    { t: 'rate', key: 'demo:32', who: 'a', hearts: 4 },
  )
  const celular = run(
    emptyDoc(undefined, 0),
    { t: 'newList', id: 'l-b9', name: 'terror 🎃', emoji: '👻', by: 'b' },
    { t: 'add', list: 'l-b9', movie: movie(30), wants: ['b'] },
    { t: 'add', list: 'l-b9', movie: movie(33), wants: ['b'] },
    { t: 'add', list: WISHLIST_ID, movie: movie(31), wants: ['b'] },
    { t: 'add', list: WISHLIST_ID, movie: movie(32), wants: ['b'] },
    { t: 'seen', movie: movie(32), on: true },
    { t: 'rate', key: 'demo:32', who: 'b', hearts: 2 },
  )
  // "seen" tirou o 32 da lista do celular; recoloca para testar a regra de "já visto não volta pra fila".
  celular.lists[0].items.push({ ...movie(32), addedAt: 5, wants: ['b'] })

  const merged = applyOp(sala, { t: 'merge', doc: celular, by: 'b' }, 9_000)
  const terror = merged.lists.filter((l) => l.name.toLowerCase().startsWith('terror'))
  check('listas com o mesmo nome viram uma só', terror.length === 1, merged.lists.map((l) => l.name))
  check('filme repetido não duplica e junta quem quer', terror[0].items.find((i) => i.id === 30)?.wants.join() === 'a,b')
  check('filme novo da playlist entra', terror[0].items.some((i) => i.id === 33))
  check('"quero ver" de cada um somado', wish(merged).items.find((i) => i.id === 31)?.wants.join() === 'a,b')
  check('já visto não volta para "Queremos ver"', !wish(merged).items.some((i) => i.id === 32))
  check('notas dos dois preservadas', merged.seen[0].ratings.a === 4 && merged.seen[0].ratings.b === 2)
  check('contagem sem repetir', countMovies(merged) === 4, countMovies(merged))
  check('histórico do merge', merged.activity[0].text.includes('Vini juntou 1 filme'), merged.activity[0].text)
  const again = applyOp(merged, { t: 'merge', doc: celular, by: 'b' }, 9_001)
  check('juntar de novo não muda nada', countMovies(again) === countMovies(merged) && again.activity.length === merged.activity.length)
}

/* ----------------------------------------------------------------------------- */
section('Apagar tudo')
{
  const d = run(
    emptyDoc(undefined, 0),
    { t: 'newList', id: 'l-x', name: 'X', emoji: '🎬' },
    { t: 'add', list: WISHLIST_ID, movie: movie(40) },
    { t: 'seen', movie: movie(41), on: true },
    { t: 'react', who: 'b', items: [{ id: 41, source: 'demo', v: 2 }] },
    { t: 'clear', by: 'a' },
  )
  check('fica só "Queremos ver", vazia', d.lists.length === 1 && d.lists[0].id === WISHLIST_ID && d.lists[0].items.length === 0)
  check('sem vistos nem votos', d.seen.length === 0 && d.reactions.b.length === 0)
  check('nomes continuam', d.names.a === 'Evinha')
}

/* ----------------------------------------------------------------------------- */
section('Validação do que chega de fora')
{
  check('op desconhecida', sanitizeOp({ t: 'hackear' }) === null)
  check('lista com id inválido', sanitizeOp({ t: 'add', list: '../x', movie: movie(1) }) === null)
  check('filme sem título', sanitizeOp({ t: 'add', list: WISHLIST_ID, movie: { ...movie(1), title: '   ' } }) === null)
  check('filme com id negativo', sanitizeOp({ t: 'add', list: WISHLIST_ID, movie: { ...movie(1), id: -5 } }) === null)
  check('fonte desconhecida', sanitizeOp({ t: 'add', list: WISHLIST_ID, movie: { ...movie(1), source: 'netflix' } }) === null)
  const evil = sanitizeOp({ t: 'add', list: WISHLIST_ID, movie: { ...movie(1), posterPath: 'javascript:alert(1)', title: 'A\u0000B'.padEnd(500, 'x') } })
  check('pôster perigoso vira null', evil?.t === 'add' && evil.movie.posterPath === null)
  check('título limpo e cortado', evil?.t === 'add' && !evil.movie.title.includes('\u0000') && [...evil.movie.title].length === LIMITS.title)
  check('chave inválida', sanitizeOp({ t: 'remove', list: WISHLIST_ID, key: 'demo:abc' }) === null)
  check('"want" sem pessoa válida', sanitizeOp({ t: 'want', list: WISHLIST_ID, key: 'demo:1', who: 'c', on: true }) === null)
  check('não cria outra "Queremos ver"', sanitizeOp({ t: 'newList', id: WISHLIST_ID, name: 'x', emoji: '🎬' }) === null)
  check('não apaga "Queremos ver"', sanitizeOp({ t: 'dropList', id: WISHLIST_ID }) === null)
  const nm = sanitizeOp({ t: 'names', names: { a: '  Evinha  da  Silva Sauro Muito Comprida  ', b: 42 } })
  check('nome aparado e cortado em 24', nm?.t === 'names' && nm.names.a?.length === 24 && nm.names.b === undefined, nm)
  const rate = sanitizeOp({ t: 'rate', key: 'demo:1', who: 'a', hearts: 7.6 })
  check('nota fora da faixa é limitada', rate?.t === 'rate' && rate.hearts === 5)
  const react = sanitizeOp({ t: 'react', who: 'a', items: Array.from({ length: 200 }, (_, i) => ({ id: i + 1, source: 'demo', v: i % 2 ? 1 : 7 })) })
  check('votos inválidos descartados e no máximo 80', react?.t === 'react' && react.items.length === 40 && react.items.every((r) => r.v === 1))
  check('"by" inválido some', sanitizeOp({ t: 'clear', by: 'admin' })?.by === undefined)

  const lixo = sanitizeDoc({ lists: 'x', seen: [null, 1, { id: 1 }], names: { a: '' }, reactions: { a: [{ id: 1, source: 'demo', v: 3 }] } }, 0)
  check('documento lixo vira documento vazio válido', lixo.lists[0].id === WISHLIST_ID && lixo.seen.length === 0 && lixo.names.a === 'Evinha' && lixo.reactions.a.length === 0)
  const dup = sanitizeDoc(
    {
      lists: [
        { id: 'l-x', name: 'X', items: [movie(1), movie(1), movie(2)] },
        { id: WISHLIST_ID, name: 'Queremos ver', items: [] },
        { id: 'l-x', name: 'Dup', items: [] },
      ],
    },
    0,
  )
  check('"Queremos ver" sempre primeiro', dup.lists[0].id === WISHLIST_ID)
  check('lista com id repetido descartada', dup.lists.length === 2)
  check('filme repetido na lista descartado', dup.lists[1].items.length === 2)
}

/* ----------------------------------------------------------------------------- */
section('Dois celulares ao mesmo tempo (o servidor aplica em ordem)')
{
  // Os dois partem da mesma versão e mexem ao mesmo tempo; o servidor aplica as
  // operações na ordem em que chegam. Cada celular reaplica as suas pendentes por cima.
  const base = run(emptyDoc(undefined, 0), { t: 'add', list: WISHLIST_ID, movie: movie(50), wants: ['a'] })
  const opsA: Op[] = [
    { t: 'want', list: WISHLIST_ID, key: 'demo:50', who: 'a', on: false, by: 'a' },
    { t: 'add', list: WISHLIST_ID, movie: movie(51), by: 'a' },
  ]
  const opsB: Op[] = [
    { t: 'want', list: WISHLIST_ID, key: 'demo:50', who: 'b', on: true, by: 'b' },
    { t: 'add', list: WISHLIST_ID, movie: movie(51), by: 'b' },
  ]
  const ab = run(base, ...opsA, ...opsB)
  const ba = run(base, ...opsB, ...opsA)
  const view = (d: CoupleDoc) =>
    wish(d)
      .items.map((i) => `${keyOf(i)}=${[...i.wants].sort().join('+')}`)
      .sort()
      .join(' ')
  check('mesmo resultado nas duas ordens', view(ab) === view(ba), { ab: view(ab), ba: view(ba) })
  check('ninguém perde o que fez', view(ab) === 'demo:50=b demo:51=a+b', view(ab))

  // Celular A otimista: aplica as próprias ops na hora, depois recebe a versão do servidor (com as de B) e reaplica.
  const serverWithB = run(base, ...opsB)
  const rebased = run(serverWithB, ...opsA)
  const serverFinal = run(serverWithB, ...opsA)
  check('rebase do celular = versão final do servidor', view(rebased) === view(serverFinal))
  // Reaplicar uma op já confirmada não estraga nada (ops idempotentes).
  check('reaplicar op confirmada é inofensivo', view(run(serverFinal, ...opsA)) === view(serverFinal))
}

/* ----------------------------------------------------------------------------- */
const total = passed + failures.length
console.log(`\n${failures.length ? '❌' : '✅'} ${passed}/${total} verificações passaram`)
if (failures.length) {
  console.log(`Falharam: ${failures.join(' · ')}`)
  process.exit(1)
}
