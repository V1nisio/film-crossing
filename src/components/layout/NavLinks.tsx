'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { NAV, isActive } from './nav'

/** Links do menu do topo (desktop). A versão sem destaque é o fallback estático. */
export function DesktopNav({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Principal" className="hidden items-center gap-0.5 lg:flex">
      {NAV.filter((i) => i.href !== '/').map((item) => {
        const active = pathname ? isActive(pathname, item.href) : false
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            title={item.label}
            className={cn(
              'relative whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-medium transition-colors xl:px-3',
              active ? 'bg-white/10 text-ink' : 'text-muted hover:bg-white/5 hover:text-ink',
            )}
          >
            {item.short}
            {item.href === '/cruzar' && (
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-rose-brand animate-pulse-soft" />
            )}
          </Link>
        )
      })}
    </nav>
  )
}

export function DesktopNavActive() {
  const pathname = usePathname()
  return <DesktopNav pathname={pathname} />
}

export function MobileTabs({ pathname }: { pathname?: string }) {
  return (
    <nav
      aria-label="Atalhos"
      className="glass-strong fixed inset-x-3 bottom-3 z-40 flex items-stretch justify-around rounded-2xl px-1 py-1.5 shadow-2xl shadow-black/50 md:hidden"
    >
      {NAV.filter((i) => i.mobile).map((item) => {
        const active = pathname ? isActive(pathname, item.href) : false
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors',
              active ? 'text-rose-soft' : 'text-subtle hover:text-ink',
            )}
          >
            <Icon className={cn('h-5 w-5', active && 'fill-rose-brand/20')} strokeWidth={active ? 2.4 : 2} />
            <span className="truncate">{item.short}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export function MobileTabsActive() {
  const pathname = usePathname()
  return <MobileTabs pathname={pathname} />
}
