'use client'

import { ExternalLink, Tv } from 'lucide-react'
import { useApp } from '@/components/AppProvider'
import { useStreamings } from '@/lib/client/stores'
import type { Provider, WatchInfo } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ProviderLogo } from './ProviderBadges'

const GROUPS: { key: keyof Omit<WatchInfo, 'link'>; label: string }[] = [
  { key: 'flatrate', label: 'Na assinatura' },
  { key: 'free', label: 'Grátis' },
  { key: 'ads', label: 'Grátis com anúncios' },
  { key: 'rent', label: 'Alugar' },
  { key: 'buy', label: 'Comprar' },
]

/** "Onde assistir", destacando os streamings que o casal já tem. */
export function WatchCard({ watch, title }: { watch: WatchInfo | null; title: string }) {
  const { mode } = useApp()
  const { ids } = useStreamings()
  const mine = new Set(ids)
  const groups = GROUPS.map((g) => ({ ...g, list: watch?.[g.key] ?? [] })).filter((g) => g.list.length)
  const hasMine = groups.some((g) => (g.key === 'flatrate' || g.key === 'free' || g.key === 'ads') && g.list.some((p) => mine.has(p.id)))

  return (
    <section className="glass rounded-3xl p-5">
      <h2 className="flex items-center gap-2 font-display text-xl">
        <Tv className="h-5 w-5 text-rose-soft" /> Onde assistir
      </h2>
      {hasMine && (
        <p className="mt-2 rounded-xl bg-mint/15 px-3 py-2 text-sm font-medium text-mint">
          🎉 Está em um streaming que vocês têm!
        </p>
      )}
      {groups.length ? (
        <div className="mt-4 space-y-4">
          {groups.map((g) => (
            <div key={g.key}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-subtle">{g.label}</p>
              <div className="flex flex-wrap gap-2">
                {g.list.map((p: Provider) => (
                  <span
                    key={p.id}
                    className={cn(
                      'flex items-center gap-2 rounded-xl bg-white/5 py-1.5 pl-1.5 pr-3 text-sm',
                      mine.has(p.id) && 'ring-2 ring-mint/70',
                    )}
                  >
                    <ProviderLogo provider={p} size="sm" />
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Sem informação de streaming no Brasil no momento.</p>
      )}
      <div className="mt-5 flex flex-col gap-1 border-t border-white/10 pt-3 text-xs text-subtle">
        {watch?.link ? (
          <a href={watch.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-rose-soft hover:underline">
            Ver todas as opções <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <a
            href={`https://www.justwatch.com/br/busca?q=${encodeURIComponent(title)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-rose-soft hover:underline"
          >
            Procurar no JustWatch <ExternalLink className="h-3 w-3" />
          </a>
        )}
        <span>{mode === 'demo' ? 'Modo demo: streamings fictícios.' : 'Dados: JustWatch via TMDB (podem atrasar alguns dias).'}</span>
      </div>
    </section>
  )
}
