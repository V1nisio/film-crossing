import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { Clock, HeartHandshake, Languages, Sparkles, Star } from 'lucide-react'
import { Flag } from '@/components/movie/Flag'
import { ListActions } from '@/components/movie/ListActions'
import { MovieRow } from '@/components/movie/MovieRow'
import { Poster } from '@/components/movie/Poster'
import { TrailerPlayer } from '@/components/movie/TrailerPlayer'
import { WatchCard } from '@/components/movie/WatchCard'
import { buttonClasses, Chip, Container } from '@/components/ui'
import { getSource } from '@/lib/sources'
import type { CardMovie, MovieDetails } from '@/lib/types'
import { formatCount, formatRating, formatRuntime, img, languageName } from '@/lib/utils'

// Sem 'use cache' aqui: `params` é dado de requisição. As chamadas ao TMDB por baixo já são cacheadas.
export async function generateMetadata({ params }: PageProps<'/filme/[id]'>): Promise<Metadata> {
  const { id } = await params
  try {
    const movie = await getSource().getMovie(Number.parseInt(id, 10), { full: true })
    if (!movie) return { title: 'Filme não encontrado' }
    return {
      title: movie.year ? `${movie.title} (${movie.year})` : movie.title,
      description: movie.overview.slice(0, 160),
    }
  } catch {
    return { title: 'Filme' }
  }
}

export default function MoviePage({ params }: PageProps<'/filme/[id]'>) {
  return (
    <Suspense fallback={<DetailsSkeleton />}>
      <MovieDetailsView params={params} />
    </Suspense>
  )
}

async function MovieDetailsView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const movieId = Number.parseInt(id, 10)
  if (!Number.isFinite(movieId)) notFound()

  const source = getSource()
  const movie = await source.getMovie(movieId, { full: true })
  if (!movie) notFound()
  const recommendations = movie.recommendations?.length
    ? movie.recommendations
    : await source.recommendations(movieId).catch(() => [])

  const backdrop = img(movie.backdropPath, 'w1280')
  const card = toCard(movie)

  return (
    <article>
      {/* ------------------------------ Cabeçalho ------------------------------ */}
      <div className="relative overflow-hidden">
        {backdrop ? (
          <img src={backdrop} alt="" aria-hidden="true" fetchPriority="low" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-rose-brand/20 via-lilac/10 to-transparent" aria-hidden="true" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-wine-900 via-wine-900/80 to-wine-900/40" aria-hidden="true" />

        <Container className="relative grid gap-8 py-10 sm:py-14 md:grid-cols-[260px_1fr]">
          <div className="mx-auto w-52 md:w-full">
            <div className="aspect-[2/3] overflow-hidden rounded-3xl shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/15">
              <Poster title={movie.title} year={movie.year} path={movie.posterPath} size="w500" priority />
            </div>
          </div>

          <div className="animate-fade-up">
            <h1 className="font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">{movie.title}</h1>
            {movie.originalTitle && movie.originalTitle !== movie.title && (
              <p className="mt-1 text-lg italic text-subtle">{movie.originalTitle}</p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
              {movie.year && <span>{movie.year}</span>}
              {movie.runtime && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-subtle" /> {formatRuntime(movie.runtime)}
                </span>
              )}
              {movie.countries.slice(0, 3).map((c) => (
                <Link key={c.code} href={`/explorar?paises=${c.code}&ordem=avaliacao`} className="inline-flex items-center gap-1.5 hover:text-ink">
                  <Flag code={c.code} /> {c.name}
                </Link>
              ))}
              {movie.originalLanguage && (
                <span className="inline-flex items-center gap-1.5">
                  <Languages className="h-4 w-4 text-subtle" /> {languageName(movie.originalLanguage)}
                </span>
              )}
              {movie.rating > 0 && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-gold">
                  <Star className="h-4 w-4 fill-gold" /> {formatRating(movie.rating)}
                  <span className="font-normal text-subtle">({formatCount(movie.voteCount)} votos)</span>
                </span>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {movie.genres.map((g) => (
                <Link key={g.id} href={`/explorar?generos=${g.id}`}>
                  <Chip tone="rose" className="hover:bg-rose-brand/25">
                    {g.name}
                  </Chip>
                </Link>
              ))}
            </div>

            {movie.tagline && <p className="mt-5 font-display text-lg italic text-gold">“{movie.tagline}”</p>}
            <p className="mt-4 max-w-3xl leading-relaxed text-ink/90">
              {movie.overview || 'Ainda não temos sinopse em português para este filme.'}
            </p>

            {movie.directors.length > 0 && (
              <p className="mt-4 text-sm text-muted">
                Direção: <span className="text-ink">{movie.directors.map((d) => d.name).join(', ')}</span>
              </p>
            )}

            <ListActions movie={card} className="mt-6" />
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/parecidos?id=${movie.id}`} className={buttonClasses('outline', 'sm')}>
                <Sparkles className="h-4 w-4 text-rose-soft" /> Achar parecidos
              </Link>
              <Link href={`/cruzar?a=${movie.id}`} className={buttonClasses('outline', 'sm')}>
                <HeartHandshake className="h-4 w-4 text-rose-soft" /> Cruzar com outro filme
              </Link>
            </div>
          </div>
        </Container>
      </div>

      {/* -------------------------------- Corpo -------------------------------- */}
      {/* minmax(0,…) + min-w-0: sem isso, a fileira do elenco alarga a coluna e a página estoura no celular. */}
      <Container className="grid grid-cols-1 gap-8 pb-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          {movie.tags.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-xl">Temas e tags</h2>
              <div className="flex flex-wrap gap-2">
                {movie.tags.slice(0, 24).map((t) => (
                  <Link
                    key={t.id}
                    href={`/explorar?tags=${encodeURIComponent(t.id)}&temas=${encodeURIComponent(t.name)}`}
                    title={t.original}
                  >
                    <Chip className="hover:border-rose-soft/50 hover:text-ink">#{t.name}</Chip>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {movie.trailerKey && (
            <section>
              <h2 className="mb-3 font-display text-xl">Trailer</h2>
              <TrailerPlayer youtubeKey={movie.trailerKey} title={movie.title} />
            </section>
          )}

          {movie.cast.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-xl">Elenco</h2>
              {/* Rolável pelo teclado também (setas), por isso o tabIndex. */}
              <div className="scrollbar-none -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label="Elenco">
                {movie.cast.map((p) => {
                  const photo = img(p.photoPath, 'w185')
                  return (
                    <div key={`${p.id}-${p.role}`} className="w-24 shrink-0 text-center">
                      <div className="mx-auto h-24 w-24 overflow-hidden rounded-full bg-wine-700 ring-1 ring-white/10">
                        {photo ? (
                          <img src={photo} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <span className="grid h-full w-full place-items-center font-display text-2xl text-muted">
                            {p.name.charAt(0)}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs font-semibold">{p.name}</p>
                      {p.role && <p className="line-clamp-1 text-[11px] text-subtle">{p.role}</p>}
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </div>
        <aside className="min-w-0">
          <WatchCard watch={movie.watch} title={movie.title} />
        </aside>
      </Container>

      {recommendations.length > 0 && (
        <Container className="mt-6">
          <MovieRow title="Quem viu este também curtiu" movies={recommendations} />
        </Container>
      )}
    </article>
  )
}

function toCard(m: MovieDetails): CardMovie {
  return {
    id: m.id,
    source: m.source,
    title: m.title,
    originalTitle: m.originalTitle,
    year: m.year,
    releaseDate: m.releaseDate,
    overview: m.overview,
    posterPath: m.posterPath,
    backdropPath: m.backdropPath,
    genreIds: m.genreIds,
    rating: m.rating,
    voteCount: m.voteCount,
    popularity: m.popularity,
    originalLanguage: m.originalLanguage,
  }
}

function DetailsSkeleton() {
  return (
    <Container className="grid gap-8 py-10 sm:py-14 md:grid-cols-[260px_1fr]">
      <div className="skeleton mx-auto aspect-[2/3] w-52 rounded-3xl md:w-full" />
      <div className="space-y-4">
        <div className="skeleton h-12 w-3/4 rounded-2xl" />
        <div className="skeleton h-4 w-1/2 rounded-full" />
        <div className="skeleton h-4 w-2/3 rounded-full" />
        <div className="skeleton h-24 w-full rounded-2xl" />
        <div className="flex gap-2">
          <div className="skeleton h-11 w-36 rounded-full" />
          <div className="skeleton h-11 w-44 rounded-full" />
        </div>
      </div>
    </Container>
  )
}
