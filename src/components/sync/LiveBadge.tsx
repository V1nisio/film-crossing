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
  const label =
    live ? 'Ao vivo: as listas estão sincronizadas' : status === 'offline' ? 'Sem internet: sincroniza quando voltar' : 'Conectando à sala do casal'
  return (
    <Link
      href="/lista"
      className="glass relative flex h-10 items-center gap-1.5 rounded-full pl-1.5 pr-2.5 text-xs font-semibold text-muted hover:text-ink"
      title={label}
      aria-label={label}
    >
      <span className="flex -space-x-2">
        <PersonAvatar who="a" name={doc.names.a} active={Boolean(doc.joined.a)} className="ring-2 ring-wine-900" />
        <PersonAvatar who="b" name={doc.names.b} active={Boolean(doc.joined.b)} className="ring-2 ring-wine-900" />
      </span>
      <span className="relative flex h-2 w-2">
        {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-60" />}
        <span className={cn('relative inline-flex h-2 w-2 rounded-full', live ? 'bg-mint' : status === 'offline' ? 'bg-gold' : 'bg-subtle')} />
      </span>
      <span className="hidden sm:inline">{live ? 'ao vivo' : status === 'offline' ? 'offline' : '…'}</span>
    </Link>
  )
}
