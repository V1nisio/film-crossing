'use client'

import Link from 'next/link'
import { Toggle } from '@/components/Toggle'
import { useApp } from '@/components/AppProvider'
import { seenIds, useCoupleState } from '@/lib/client/couple'
import { usePrefs, useStreamings } from '@/lib/client/stores'
import { cn } from '@/lib/utils'

/**
 * Lê as preferências do casal e devolve os parâmetros de API correspondentes
 * (streamings + excluir já vistos).
 */
export function usePreferenceParams() {
  const { mode } = useApp()
  const { prefs } = usePrefs()
  const { ids } = useStreamings()
  const { doc } = useCoupleState()
  const params = new URLSearchParams()
  const onlyMine = prefs.onlyMine && ids.length > 0
  if (onlyMine) params.set('streamings', ids.join(','))
  if (prefs.hideSeen) {
    const ex = seenIds(doc, mode)
    if (ex.length) params.set('excluir', ex.slice(0, 200).join(','))
  }
  return { params, onlyMine, providerIds: ids, hideSeen: prefs.hideSeen, seenCount: doc.seen.length }
}

/** Chaves "Só nos nossos streamings" e "Esconder os que já vimos". */
export function PrefToggles({ className }: { className?: string }) {
  const { prefs, update } = usePrefs()
  const { ids } = useStreamings()
  return (
    <div className={cn('flex flex-wrap items-center gap-x-6 gap-y-3', className)}>
      <Toggle
        checked={prefs.onlyMine && ids.length > 0}
        disabled={!ids.length}
        onChange={(v) => update({ onlyMine: v })}
        label="Só nos nossos streamings"
        hint={
          ids.length ? (
            `${ids.length} ${ids.length === 1 ? 'serviço escolhido' : 'serviços escolhidos'}`
          ) : (
            <Link href="/ajustes" className="text-rose-soft underline-offset-2 hover:underline">
              Escolher nossos streamings
            </Link>
          )
        }
      />
      <Toggle checked={prefs.hideSeen} onChange={(v) => update({ hideSeen: v })} label="Esconder os que já vimos" />
    </div>
  )
}
