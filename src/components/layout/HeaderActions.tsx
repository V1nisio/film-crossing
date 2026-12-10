'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { Menu, Search, X } from 'lucide-react'
import { MovieSearch } from '@/components/search/MovieSearch'
import { LiveBadge } from '@/components/sync/LiveBadge'
import { cn } from '@/lib/utils'
import { NAV, SETTINGS_ITEM, isActive } from './nav'

/** Busca do topo + menu do celular. */
export function HeaderActions() {
  const router = useRouter()
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const SettingsIcon = SETTINGS_ITEM.icon

  return (
    <>
      <div className="flex items-center gap-2">
        <LiveBadge />
        <MovieSearch
          className="hidden w-52 xl:block 2xl:w-64"
          placeholder="Buscar filme…"
          onSelect={(m) => router.push(`/filme/${m.id}`)}
        />
        <button
          type="button"
          onClick={() => setSearchOpen((v) => !v)}
          className="glass grid h-10 w-10 place-items-center rounded-full text-muted hover:text-ink xl:hidden"
          aria-label={searchOpen ? 'Fechar a busca' : 'Buscar filme'}
          aria-expanded={searchOpen}
        >
          {searchOpen ? <X className="h-[18px] w-[18px]" /> : <Search className="h-[18px] w-[18px]" />}
        </button>
        <Link
          href={SETTINGS_ITEM.href}
          className="glass hidden h-10 w-10 place-items-center rounded-full text-muted hover:text-ink lg:grid"
          aria-label="Ajustes"
          title="Ajustes: nossos streamings e preferências"
        >
          <SettingsIcon className="h-[18px] w-[18px]" />
        </Link>
        <button
          ref={menuButton}
          type="button"
          onClick={() => setMenuOpen(true)}
          className="glass grid h-10 w-10 place-items-center rounded-full text-muted hover:text-ink lg:hidden"
          aria-label="Abrir menu"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
        >
          <Menu className="h-[18px] w-[18px]" />
        </button>
      </div>

      {searchOpen && (
        <div className="absolute inset-x-0 top-full border-b border-white/10 bg-wine-900/95 px-4 py-3 backdrop-blur-xl xl:hidden">
          <MovieSearch
            autoFocus
            placeholder="Buscar filme…"
            onSelect={(m) => {
              setSearchOpen(false)
              router.push(`/filme/${m.id}`)
            }}
          />
        </div>
      )}

      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} returnFocusTo={menuButton} />}
    </>
  )
}

/** Menu do celular: diálogo de verdade (foco preso dentro, Esc fecha, foco volta ao botão). */
function MobileMenu({ onClose, returnFocusTo }: { onClose: () => void; returnFocusTo: RefObject<HTMLButtonElement | null> }) {
  const pathname = usePathname()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const opener = returnFocusTo.current
    panel.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    const root = document.documentElement
    const previous = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = previous
      opener?.focus()
    }
  }, [returnFocusTo])

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !panel.current) return
    const items = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu" onKeyDown={onKeyDown}>
      {/* Fundo clicável só para toque/mouse: no teclado, "Fechar" e Esc fazem o mesmo. */}
      <button type="button" tabIndex={-1} className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-label="Fechar menu" onClick={onClose} />
      <div ref={panel} className="glass-strong absolute inset-y-0 right-0 flex w-[min(20rem,85vw)] flex-col gap-1 overflow-y-auto p-4 animate-fade-up">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-display text-xl">Menu</span>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-white/5"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav aria-label="Todas as páginas" className="flex flex-col gap-1">
          {[...NAV, SETTINGS_ITEM].map((item) => {
            const Icon = item.icon
            const active = pathname ? isActive(pathname, item.href) : false
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors',
                  active ? 'bg-white/[0.08] text-ink' : 'text-muted hover:bg-white/5 hover:text-ink',
                )}
              >
                <Icon className="h-5 w-5 text-rose-soft" />
                {item.label}
              </Link>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
