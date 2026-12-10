import Link from 'next/link'
import { cn } from '@/lib/utils'

/** Logo: dois baldes de pipoca formando um coração. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn('h-9 w-9', className)} aria-hidden="true">
      <defs>
        <linearGradient id="logo-love" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff9ab6" />
          <stop offset="0.55" stopColor="#ff5c8a" />
          <stop offset="1" stopColor="#c2459c" />
        </linearGradient>
      </defs>
      <path
        d="M24 42.5C14.5 35.6 5.5 28.4 5.5 18.6 5.5 12.2 10.4 7.5 16.4 7.5c3.4 0 6 1.6 7.6 4.1 1.6-2.5 4.2-4.1 7.6-4.1 6 0 10.9 4.7 10.9 11.1 0 9.8-9 17-18.5 23.9z"
        fill="url(#logo-love)"
      />
      <path d="M15 21.5h7.2l-1.1 12.3h-5z M25.8 21.5H33l-1.1 12.3h-5z" fill="#fff4f7" opacity="0.95" />
      <path d="M16.6 21.5l.4 12.3 M19.4 21.5l-.3 12.3 M27.4 21.5l.4 12.3 M30.2 21.5l-.3 12.3" stroke="#ff5c8a" strokeWidth="1.1" />
      <circle cx="16.4" cy="19.6" r="2" fill="#ffe6b8" />
      <circle cx="19.6" cy="18.6" r="2.2" fill="#fff" />
      <circle cx="21.4" cy="20.4" r="1.6" fill="#ffd791" />
      <circle cx="27.2" cy="19.4" r="2" fill="#fff" />
      <circle cx="30.4" cy="18.4" r="2.2" fill="#ffe6b8" />
      <circle cx="32.2" cy="20.4" r="1.6" fill="#fff" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn('group flex items-center gap-2.5', className)} aria-label="Film Crossing — início">
      <LogoMark className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" />
      <span className="whitespace-nowrap font-display text-xl leading-none tracking-tight">
        Film <span className="italic text-rose-soft">Crossing</span>
      </span>
    </Link>
  )
}
