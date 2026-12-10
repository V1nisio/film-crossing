'use client'

import Link from 'next/link'
import { useCoupleState } from '@/lib/client/couple'
import { cn } from '@/lib/utils'
import { PersonAvatar } from './People'

/** Selo do topo quando o celular está na sala do casal: avatares + bolinha de "ao vivo". */
export function LiveBadge() {
  const { room, doc, status, ready } = useCoupleState()
  if (!ready || !room) return null
  const live = status === 'ao-vivo'
  const state =
    live ? 'ao vivo, as listas estão sincronizadas' : status === 'offline' ? 'sem internet, sincroniza quando voltar' : 'conectando'
  const label = `Sala de ${doc.names.a} e ${doc.names.b}: ${state}`
  return (
    <Link
      href="/lista"
      className="glass relative flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full pl-1.5 pr-3 text-xs font-semibold text-muted hover:text-ink"
      title={label}
    >
      {/* Nome para leitores de tela vem do texto (as iniciais visíveis são só decoração). */}
      <span className="sr-only">{label}</span>
      <span className="flex -space-x-2" aria-hidden="true">
        <PersonAvatar who="a" name={doc.names.a} active={Boolean(doc.joined.a)} className="ring-2 ring-wine-900" />
        <PersonAvatar who="b" name={doc.names.b} active={Boolean(doc.joined.b)} className="ring-2 ring-wine-900" />
      </span>
      <span className="relative flex h-2 w-2" aria-hidden="true">
        {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-60" />}
        <span className={cn('relative inline-flex h-2 w-2 rounded-full', live ? 'bg-mint' : status === 'offline' ? 'bg-gold' : 'bg-subtle')} />
      </span>
    </Link>
  )
}
