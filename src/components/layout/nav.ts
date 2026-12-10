import {
  Bookmark,
  Compass,
  Flame,
  Gift,
  HeartHandshake,
  House,
  LayoutGrid,
  Settings,
  Sparkles,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  href: string
  label: string
  short: string
  icon: LucideIcon
  /** Aparece na barra inferior do celular. */
  mobile?: boolean
}

export const NAV: NavItem[] = [
  { href: '/', label: 'Início', short: 'Início', icon: House, mobile: true },
  { href: '/para-voces', label: 'Feito pra vocês', short: 'Pra vocês', icon: Gift },
  { href: '/cruzar', label: 'Cruzar', short: 'Cruzar', icon: HeartHandshake, mobile: true },
  { href: '/parecidos', label: 'Parecidos', short: 'Parecidos', icon: Sparkles },
  { href: '/explorar', label: 'Explorar', short: 'Explorar', icon: Compass, mobile: true },
  { href: '/categorias', label: 'Categorias', short: 'Climas', icon: LayoutGrid },
  { href: '/assistente', label: 'Me ajuda', short: 'Me ajuda', icon: WandSparkles },
  { href: '/match', label: 'Match', short: 'Match', icon: Flame, mobile: true },
  { href: '/lista', label: 'Nossa lista', short: 'Lista', icon: Bookmark, mobile: true },
]

export const SETTINGS_ITEM: NavItem = { href: '/ajustes', label: 'Ajustes', short: 'Ajustes', icon: Settings }

export function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}
