'use client'

import { useState } from 'react'
import { ArrowRight, Info, RefreshCw } from 'lucide-react'
import { MovieCard, MovieGrid } from '@/components/movie/MovieCard'
import { PersonAvatar } from '@/components/sync/People'
import { Toggle } from '@/components/Toggle'
import { buttonClasses, ButtonLink, Chip, EmptyState, ErrorBox, GridSkeleton } from '@/components/ui'
import { useCouple } from '@/lib/client/couple'
import { usePrefs, useStreamings } from '@/lib/client/stores'
import { useCoupleRecs } from '@/lib/client/useCoupleRecs'
import type { Who } from '@/lib/sync/types'
import type { CoupleScored, TasteChip, TasteProfileSummary } from '@/lib/types'
import { cn } from '@/lib/utils'

type Names = Record<Who, string>

function ProfileCard({ who, name, profile, count }: { who: Who; name: string; profile?: TasteProfileSummary; count: number }) {
  const likes = profile?.likes ?? []
  const dislikes = profile?.dislikes ?? []
  return (
    <div className={cn('glass rounded-3xl p-5', who === 'a' ? 'border-side-a/20' : 'border-side-b/20')}>
      <div className="flex items-center gap-3">
        <PersonAvatar who={who} name={name} size="md" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{name}</p>
          <p className="text-xs text-subtle">
            {count ? `${count} ${count === 1 ? 'pista' : 'pistas'} de gosto` : 'ainda sem pistas de gosto'}
          </p>
        </div>
      </div>
      {count === 0 ? (
        <p className="mt-4 text-sm text-muted">
          Ainda não sei do que {name} gosta. Um Match ou uns corações em filmes já vistos resolvem. 😉
        </p>
      ) : !profile ? (
        <div className="skeleton mt-4 h-16 rounded-2xl" />
      ) : (
        <div className="mt-4 space-y-3">
          {likes.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-subtle">Curte</p>
              <div className="flex flex-wrap gap-1.5">
                {likes.map((c) => (
                  <Chip key={`${c.kind}:${c.label}`} tone={who}>
                    {c.label}
                  </Chip>
                ))}
              </div>
            </div>
          )}
          {dislikes.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-subtle">Passa longe</p>
              <div className="flex flex-wrap gap-1.5">
                {dislikes.map((c) => (
                  <Chip key={`${c.kind}:${c.label}`} tone="muted">
                    {c.label}
                  </Chip>
                ))}
              </div>
            </div>
          )}
          {!likes.length && !dislikes.length && <p className="text-sm text-muted">Poucas pistas ainda — o retrato fica mais nítido com o uso.</p>}
        </div>
      )}
    </div>
  )
}

function SharedCard({ shared, names }: { shared?: TasteChip[]; names: Names }) {
  if (!shared?.length) return null
  return (
    <div className="glass rounded-3xl p-5">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-side-all">💞 O que {names.a} e {names.b} curtem</p>
      <div className="flex flex-wrap gap-1.5">
        {shared.map((c) => (
          <Chip key={`${c.kind}:${c.label}`} tone="all">
            {c.label}
          </Chip>
        ))}
      </div>
    </div>
  )
}

/** Barrinhas de compatibilidade de cada um + o porquê. */
function FitFooter({ r, names }: { r: CoupleScored; names: Names }) {
  const best = r.people
    .filter((p) => p.because)
    .sort((x, y) => Number(y.because?.liked) - Number(x.because?.liked) || (y.match ?? 0) - (x.match ?? 0))[0]
  return (
    <div className="mt-2 space-y-1 px-0.5">
      {r.people.map((p) => (
        <div key={p.who} className="flex items-center gap-1.5 text-[11px]" title={p.match === null ? `Ainda sem dados de ${names[p.who]}` : `${names[p.who]}: ${p.match}%`}>
          <PersonAvatar who={p.who} name={names[p.who]} size="xs" />
          {p.match === null ? (
            <span className="text-subtle">sem dados ainda</span>
          ) : (
            <>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <span className={cn('block h-full rounded-full', p.who === 'a' ? 'bg-side-a' : 'bg-side-b')} style={{ width: `${Math.max(4, p.match)}%` }} />
              </span>
              <span className="w-8 text-right tabular-nums text-muted">{p.match}%</span>
            </>
          )}
        </div>
      ))}
      {best?.because && (
        <p className="line-clamp-2 pt-0.5 text-[11px] leading-snug text-subtle">
          {best.because.liked ? (
            <>
              💡 {names[best.who]} curtiu <span className="text-muted">{best.because.title}</span>
            </>
          ) : (
            <>
              ⚠️ lembra <span className="text-muted">{best.because.title}</span>, que {names[best.who]} não curtiu
            </>
          )}
        </p>
      )}
    </div>
  )
}

export function ParaVocesClient() {
  const { names } = useCouple()
  const { prefs } = usePrefs()
  const { ids: providers } = useStreamings()
  const [onlyMine, setOnlyMine] = useState(prefs.onlyMine)
  const { data, previous, loading, error, reload, ready, hasTaste, counts, stale, refresh } = useCoupleRecs({ limit: 24, onlyMine })
  const shown = data ?? previous

  if (!ready) return <GridSkeleton />

  if (!hasTaste) {
    return (
      <EmptyState
        emoji="🧠"
        title={`Ainda não sei o gosto de ${names.a} e ${names.b}`}
        action={
          <>
            <ButtonLink href="/match">
              Jogar o Match <ArrowRight className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href="/explorar" variant="glass">
              Explorar filmes
            </ButtonLink>
            <ButtonLink href="/lista" variant="ghost">
              Nossa lista
            </ButtonLink>
          </>
        }
      >
        O algoritmo aprende com três coisas: os votos de cada um no Match, o coração de “quero ver” e as notas em corações dos
        filmes que vocês já viram. Comecem por qualquer uma.
      </EmptyState>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <ProfileCard who="a" name={names.a} profile={shown?.profiles[0]} count={counts.a} />
        <ProfileCard who="b" name={names.b} profile={shown?.profiles[1]} count={counts.b} />
      </div>
      <SharedCard shared={shown?.shared} names={names} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Toggle
          checked={onlyMine && providers.length > 0}
          disabled={!providers.length}
          onChange={setOnlyMine}
          label="Só nos nossos streamings"
          hint={providers.length ? undefined : 'Escolham os streamings em Ajustes'}
        />
        {stale && (
          <button type="button" onClick={refresh} className={buttonClasses('gold', 'sm')}>
            <RefreshCw className="h-4 w-4" /> Vocês curtiram coisas novas — atualizar
          </button>
        )}
      </div>

      {shown?.meta.notice && (
        <p className="flex gap-2 rounded-2xl bg-gold/10 px-4 py-3 text-sm text-gold">
          <Info className="mt-0.5 h-4 w-4 shrink-0" /> {shown.meta.notice}
        </p>
      )}

      {error && !shown ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !shown ? (
        <GridSkeleton />
      ) : shown.results.length ? (
        <div className={cn('transition-opacity', loading && 'opacity-60')}>
          <MovieGrid>
            {shown.results.map((r) => (
              <MovieCard
                key={r.movie.id}
                movie={r.movie}
                badge={
                  <span
                    className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-1 text-[11px] font-bold text-rose-soft backdrop-blur-md"
                    title={r.summary}
                  >
                    {r.match}% 💘
                  </span>
                }
                footer={<FitFooter r={r} names={names} />}
              />
            ))}
          </MovieGrid>
        </div>
      ) : (
        <EmptyState emoji="🔎" title="Nada novo por aqui agora">
          {onlyMine ? 'Tentem desligar “Só nos nossos streamings” para ver mais opções.' : 'Curtam mais alguns filmes para o algoritmo achar outros caminhos.'}
        </EmptyState>
      )}

      <details className="glass rounded-3xl p-5 text-sm text-muted">
        <summary className="cursor-pointer font-semibold text-ink">Como o algoritmo de vocês funciona?</summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 marker:text-rose-soft">
          <li>
            Cada um tem o seu retrato de gosto. Ele aprende com as <strong className="text-ink">notas em corações</strong> (5 ♥ pesa
            muito; 1–2 ♥ ensinam o que evitar), o <strong className="text-ink">quero ver</strong> e os votos do{' '}
            <strong className="text-ink">Match</strong>.
          </li>
          <li>
            Os filmes candidatos são comparados com o retrato de cada pessoa (gêneros, temas, estilo, país, época e equipe). As
            barrinhas mostram o quanto cada um deve curtir.
          </li>
          <li>
            A nota final favorece o que agrada <strong className="text-ink">aos dois</strong>: um filme que só um amaria fica atrás
            de um que os dois gostariam.
          </li>
          <li>Os filmes que já estão nas listas ou que vocês já viram não aparecem aqui.</li>
        </ul>
      </details>
    </div>
  )
}
