import Link from 'next/link'
import type { Mood } from '@/data/moods'
import { cn } from '@/lib/utils'

export function MoodCard({ mood, className }: { mood: Mood; className?: string }) {
  const [c1, c2] = mood.colors
  return (
    <Link
      href={`/categorias/${mood.slug}`}
      className={cn(
        'group relative flex min-h-36 flex-col justify-end overflow-hidden rounded-3xl p-5 ring-1 ring-white/10 transition duration-300 hover:-translate-y-1 hover:ring-white/25',
        className,
      )}
      style={{ background: `linear-gradient(150deg, ${c1}, ${c2})` }}
    >
      <span
        className="absolute -right-3 -top-4 text-5xl opacity-90 sm:text-7xl transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110"
        aria-hidden="true"
      >
        {mood.emoji}
      </span>
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" aria-hidden="true" />
      <div className="relative">
        <h3 className="pr-4 font-display text-lg leading-tight text-white sm:pr-6 sm:text-xl">{mood.title}</h3>
        <p className="mt-1 line-clamp-2 text-xs text-white/75">{mood.description}</p>
      </div>
    </Link>
  )
}
