'use client'

import { Heart } from 'lucide-react'
import { PersonAvatar } from '@/components/sync/People'
import { couple, useLists } from '@/lib/client/couple'
import { otherOf } from '@/lib/sync/types'
import type { CardMovie } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * Coraçãozinho de "quero ver" sobre o pôster. Cada um marca o seu: a bolinha
 * no canto mostra quando o outro também quer (ou quer e você ainda não marcou).
 */
export function HeartButton({
  movie,
  className,
  size = 'md',
}: {
  movie: CardMovie
  /** Posição (ex.: "absolute right-2 top-2"). Sem ela, o botão fica no fluxo. */
  className?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const { wantState, me, doc } = useLists()
  const st = wantState(movie)
  const partner = me ? otherOf(me) : null
  const partnerName = partner ? doc.names[partner] : ''

  const label = st.mine
    ? st.partner
      ? `Vocês dois querem ver ${movie.title}. Tirar o meu coração`
      : `Tirar ${movie.title} da lista`
    : st.partner
      ? `${partnerName} quer ver ${movie.title}. Querer também`
      : `Quero ver ${movie.title}`

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        couple.toggleHeart(movie)
      }}
      aria-pressed={st.mine}
      aria-label={label}
      title={st.both ? 'Os dois querem 💞' : st.partner ? `${partnerName} quer ver` : st.mine ? 'Na nossa lista' : 'Quero ver'}
      className={cn(
        'grid place-items-center rounded-full backdrop-blur-md transition-all duration-200 hover:scale-110',
        size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9',
        st.mine ? 'bg-rose-brand text-white shadow-lg shadow-rose-brand/40' : 'bg-black/45 text-white/90 hover:bg-black/65',
        className ?? 'relative',
      )}
    >
      <Heart key={String(st.mine)} className={cn('h-[18px] w-[18px]', st.mine && 'animate-pop-in fill-white')} />
      {partner && st.partner && (
        <PersonAvatar who={partner} name={partnerName} size="xs" className="absolute -right-1.5 -top-1.5 ring-2 ring-wine-900" />
      )}
    </button>
  )
}
