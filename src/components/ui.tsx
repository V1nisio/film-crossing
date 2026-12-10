import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { Heart } from 'lucide-react'
import { cn } from '@/lib/utils'

/* ---------------------------------- Botões ---------------------------------- */

type Variant = 'love' | 'glass' | 'ghost' | 'outline' | 'gold'
type Size = 'sm' | 'md' | 'lg'

export function buttonClasses(variant: Variant = 'love', size: Size = 'md', className?: string) {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
    size === 'sm' && 'h-9 px-4 text-sm',
    size === 'md' && 'h-11 px-5 text-sm',
    size === 'lg' && 'h-13 px-6 text-base',
    variant === 'love' &&
      'bg-love text-white shadow-[0_10px_30px_-10px_rgba(255,92,138,0.8)] hover:-translate-y-px hover:shadow-[0_14px_36px_-10px_rgba(255,92,138,0.95)]',
    variant === 'glass' && 'glass text-ink hover:bg-white/10',
    variant === 'ghost' && 'text-muted hover:bg-white/5 hover:text-ink',
    variant === 'outline' && 'border border-white/15 text-ink hover:border-rose-soft/60 hover:bg-white/5',
    variant === 'gold' && 'bg-gold text-wine-950 hover:brightness-105',
    className,
  )
}

export function Button({
  variant,
  size,
  className,
  ...props
}: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClasses(variant, size, className)} {...props} />
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />
}

/* ----------------------------------- Chips ----------------------------------- */

export type ChipTone = 'default' | 'a' | 'b' | 'all' | 'rose' | 'muted'

export function chipClasses(tone: ChipTone = 'default', className?: string) {
  return cn(
    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium leading-none whitespace-nowrap',
    tone === 'default' && 'border-white/12 bg-white/5 text-muted',
    tone === 'muted' && 'border-transparent bg-white/5 text-subtle',
    tone === 'rose' && 'border-rose-brand/40 bg-rose-brand/15 text-rose-soft',
    tone === 'a' && 'border-side-a/40 bg-side-a/15 text-side-a',
    tone === 'b' && 'border-side-b/40 bg-side-b/15 text-side-b',
    tone === 'all' && 'border-side-all/45 bg-side-all/15 text-side-all',
    className,
  )
}

export function Chip({ tone, className, ...props }: ComponentProps<'span'> & { tone?: ChipTone }) {
  return <span className={chipClasses(tone, className)} {...props} />
}

/* --------------------------------- Seções --------------------------------- */

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="mx-auto max-w-6xl px-4 pb-6 pt-8 sm:px-6 sm:pt-12">
      {eyebrow && (
        <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-rose-soft">
          {eyebrow}
        </p>
      )}
      <h1 className="font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">{title}</h1>
      {subtitle && <p className="mt-3 max-w-2xl text-base text-muted sm:text-lg">{subtitle}</p>}
      {children}
    </header>
  )
}

export function SectionHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-4 flex items-end justify-between gap-4', className)}>
      <div>
        <h2 className="font-display text-2xl leading-tight tracking-tight sm:text-[1.7rem]">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-subtle">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Container({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mx-auto max-w-6xl px-4 sm:px-6', className)} {...props} />
}

export function EmptyState({
  emoji = '🍿',
  title,
  children,
  action,
  className,
}: {
  emoji?: string
  title: ReactNode
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('glass flex flex-col items-center rounded-3xl px-6 py-12 text-center', className)}>
      <div className="mb-3 text-5xl" aria-hidden="true">
        {emoji}
      </div>
      <h3 className="font-display text-2xl">{title}</h3>
      {children && <div className="mt-2 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-brand/30 bg-rose-brand/10 px-5 py-6 text-center text-sm text-rose-soft">
      <span className="text-2xl" aria-hidden="true">
        💔
      </span>
      <p>{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className={buttonClasses('outline', 'sm')}>
          Tentar de novo
        </button>
      )}
    </div>
  )
}

/* ------------------------------ Carregamento ------------------------------ */

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="skeleton aspect-[2/3] rounded-2xl" />
      <div className="skeleton mt-3 h-3.5 w-3/4 rounded-full" />
      <div className="skeleton mt-2 h-3 w-1/2 rounded-full" />
    </div>
  )
}

export function GridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  )
}

export function HeartSpinner({ label, className }: { label?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-3 py-10 text-center', className)} role="status">
      <Heart className="h-10 w-10 animate-heartbeat fill-rose-brand text-rose-brand" />
      {label && <p className="text-sm text-muted">{label}</p>}
    </div>
  )
}

/* -------------------------------- Decoração -------------------------------- */

const FLOATING = [
  { left: '4%', size: 14, delay: '0s', duration: '11s' },
  { left: '12%', size: 22, delay: '3s', duration: '13s' },
  { left: '21%', size: 12, delay: '6s', duration: '10s' },
  { left: '33%', size: 18, delay: '1.5s', duration: '14s' },
  { left: '46%', size: 10, delay: '8s', duration: '12s' },
  { left: '58%', size: 20, delay: '4.5s', duration: '15s' },
  { left: '67%', size: 13, delay: '0.8s', duration: '11.5s' },
  { left: '78%', size: 24, delay: '6.8s', duration: '16s' },
  { left: '87%', size: 15, delay: '2.2s', duration: '12.5s' },
  { left: '95%', size: 11, delay: '9.5s', duration: '10.5s' },
]

/** Corações flutuando ao fundo (posições fixas para renderizar igual no servidor e no navegador). */
export function FloatingHearts({ className }: { className?: string }) {
  return (
    <div className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)} aria-hidden="true">
      {FLOATING.map((h, i) => (
        <Heart
          key={i}
          className="absolute -bottom-8 animate-float-up fill-rose-brand/40 text-rose-brand/40"
          style={{ left: h.left, width: h.size, height: h.size, animationDelay: h.delay, animationDuration: h.duration }}
        />
      ))}
    </div>
  )
}
