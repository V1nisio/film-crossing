'use client'

import { Check, Heart } from 'lucide-react'
import { AddToListMenu, RatingRows } from '@/components/list/ListBits'
import { PersonAvatar } from '@/components/sync/People'
import { buttonClasses } from '@/components/ui'
import { couple, useLists } from '@/lib/client/couple'
import { otherOf } from '@/lib/sync/types'
import type { CardMovie } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Página do filme: "Quero ver" (de cada um), guardar em listas, "Já vimos" e a nota de cada um. */
export function ListActions({ movie, className }: { movie: CardMovie; className?: string }) {
  const { wantState, seenItem, me, doc } = useLists()
  const st = wantState(movie)
  const seen = seenItem(movie)
  const names = doc.names
  const partner = me ? otherOf(me) : null

  const wantLabel = st.mine
    ? st.both
      ? 'Os dois querem 💞'
      : 'Na nossa lista'
    : st.partner && partner
      ? `${names[partner]} quer — eu também!`
      : 'Quero ver'

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => couple.toggleHeart(movie)}
          aria-pressed={st.mine}
          className={buttonClasses(st.mine ? 'love' : 'glass', 'md')}
        >
          <Heart key={String(st.mine)} className={cn('h-4 w-4', st.mine && 'animate-pop-in fill-white')} />
          {wantLabel}
        </button>
        <AddToListMenu movie={movie} />
        <button
          type="button"
          onClick={() => couple.setSeen(movie, !seen)}
          aria-pressed={Boolean(seen)}
          className={buttonClasses(seen ? 'gold' : 'glass', 'md')}
        >
          <Check className="h-4 w-4" />
          {seen ? 'Já vimos' : 'Marcar como visto'}
        </button>
      </div>

      {st.item && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {(['a', 'b'] as const).map((w) => (
            <span key={w} className="inline-flex items-center gap-1.5">
              <PersonAvatar who={w} name={names[w]} size="xs" active={st.item!.wants.includes(w)} />
              {names[w]} {st.item!.wants.includes(w) ? 'quer ver' : 'ainda não marcou'}
            </span>
          ))}
        </p>
      )}

      {seen && (
        <div className="glass inline-block rounded-2xl px-3 py-2.5">
          <p className="mb-1.5 text-xs font-semibold text-subtle">Quanto cada um gostou?</p>
          <RatingRows item={seen} names={names} />
        </div>
      )}
    </div>
  )
}
