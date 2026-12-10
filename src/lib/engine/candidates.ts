import type { DiscoverFilters } from '@/lib/filters'
import type { MovieSource } from '@/lib/sources/types'
import type { Movie, MovieDetails, Paged } from '@/lib/types'
import { uniq } from '@/lib/utils'
import { topTagIds, type Features } from './features'

/**
 * GERAÇÃO DE CANDIDATOS
 *
 * Antes de pontuar, precisamos de uma "peneira" de filmes possíveis. Juntamos
 * várias fontes e anotamos de onde cada candidato veio (sinais), porque isso
 * também vira explicação ("quem gosta de X costuma gostar deste").
 *
 * Sinais:
 *  - rec:ID   → recomendações da fonte para o filme ID
 *  - sim:ID   → "similares" da fonte para o filme ID
 *  - dir:ID   → mesmo diretor do filme ID
 *  - genre:all / genre:pair → combinações de gêneros das referências
 *  - tag:all / tag:cross / tag:ref → combinações de temas
 *  - prov     → veio de uma busca dentro dos streamings do casal
 */

export interface Candidate {
  movie: Movie
  signals: Set<string>
}

interface GatherOptions {
  providers?: number[]
  onlyProviders: boolean
  exclude: Set<number>
}

export async function gatherCandidates(
  source: MovieSource,
  refs: MovieDetails[],
  refFeatures: Features[],
  opts: GatherOptions,
): Promise<Map<number, Candidate>> {
  const pool = new Map<number, Candidate>()
  const refIds = new Set(refs.map((r) => r.id))
  const tasks: Promise<void>[] = []

  const add = (list: Movie[], signal: string) => {
    for (const m of list) {
      if (refIds.has(m.id) || opts.exclude.has(m.id)) continue
      let c = pool.get(m.id)
      if (!c) {
        c = { movie: m, signals: new Set() }
        pool.set(m.id, c)
      }
      c.signals.add(signal)
    }
  }

  const run = (promise: Promise<Movie[] | Paged<Movie>>, signal: string) => {
    tasks.push(
      promise
        .then((r) => add(Array.isArray(r) ? r : r.results, signal))
        .catch((err) => console.warn(`[candidatos] ${signal} falhou:`, err instanceof Error ? err.message : err)),
    )
  }
  const discover = (f: DiscoverFilters) => source.discover(f)

  // 1) Sinais "colaborativos" e de semelhança da própria fonte.
  for (const r of refs) {
    run(source.recommendations(r.id, 1), `rec:${r.id}`)
    run(source.recommendations(r.id, 2), `rec:${r.id}`)
    run(source.similar(r.id), `sim:${r.id}`)
    const directors = r.directors.slice(0, 2).map((d) => d.id)
    if (directors.length) run(discover({ people: directors, sort: 'votos', minVotes: 80 }), `dir:${r.id}`)
  }

  // 2) Gêneros: os que todos compartilham e combinações "um de cada".
  const sharedGenres = refs[0].genreIds.filter((g) => refs.every((r) => r.genreIds.includes(g)))
  if (sharedGenres.length && refs.length > 1) {
    run(discover({ genres: sharedGenres.slice(0, 2), sort: 'avaliacao', minVotes: 300 }), 'genre:all')
    run(discover({ genres: sharedGenres.slice(0, 2), sort: 'votos', minVotes: 200 }), 'genre:all')
  }
  if (refs.length >= 2) {
    const pairs = new Set<string>()
    for (const ga of refs[0].genreIds.slice(0, 2)) {
      for (const gb of refs[1].genreIds.slice(0, 2)) {
        if (ga !== gb) pairs.add([ga, gb].sort((x, y) => x - y).join(','))
      }
    }
    for (const pair of [...pairs].slice(0, 4)) {
      run(discover({ genres: pair.split(',').map(Number), genreMode: 'and', sort: 'votos', minVotes: 150 }), 'genre:pair')
    }
  } else {
    const top = refs[0].genreIds.slice(0, 2)
    if (top.length) {
      run(discover({ genres: top, genreMode: 'and', sort: 'votos', minVotes: 200 }), 'genre:ref')
      run(discover({ genres: top, genreMode: 'and', sort: 'avaliacao', minVotes: 300 }), 'genre:ref')
    }
  }

  // 3) Temas (tags): os compartilhados e o "tema de um no gênero do outro".
  const tagLists = refFeatures.map((f) => topTagIds(f, 4))
  const sharedTags = tagLists[0].filter((t) => tagLists.every((l) => l.includes(t)))
  if (refs.length >= 2) {
    if (sharedTags.length) run(discover({ tags: sharedTags, sort: 'votos', minVotes: 60 }), 'tag:all')
    const [a, b] = refs
    if (tagLists[0].length && b.genreIds[0]) {
      run(discover({ tags: tagLists[0].slice(0, 3), genres: [b.genreIds[0]], sort: 'votos', minVotes: 60 }), 'tag:cross')
    }
    if (tagLists[1].length && a.genreIds[0]) {
      run(discover({ tags: tagLists[1].slice(0, 3), genres: [a.genreIds[0]], sort: 'votos', minVotes: 60 }), 'tag:cross')
    }
  } else if (tagLists[0].length) {
    run(discover({ tags: tagLists[0], sort: 'votos', minVotes: 60 }), 'tag:ref')
  }

  // 4) Garante opções dentro dos streamings do casal.
  if (opts.onlyProviders && opts.providers?.length) {
    const providers = opts.providers
    const mainGenres = sharedGenres.length ? sharedGenres.slice(0, 1) : uniq(refs.map((r) => r.genreIds[0]).filter(Boolean))
    if (mainGenres.length) {
      run(discover({ genres: mainGenres, genreMode: 'or', providers, sort: 'votos', minVotes: 150 }), 'prov')
    }
    for (const r of refs) {
      if (r.genreIds.length) {
        run(discover({ genres: r.genreIds.slice(0, 2), genreMode: 'and', providers, sort: 'popularidade', minVotes: 80 }), 'prov')
      }
    }
    const tags = uniq([...sharedTags, ...tagLists.flat()]).slice(0, 6)
    if (tags.length) run(discover({ tags, providers, sort: 'votos', minVotes: 40 }), 'prov')
  }

  await Promise.all(tasks)
  return pool
}
