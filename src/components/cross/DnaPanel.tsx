import { Heart } from 'lucide-react'
import { Chip } from '@/components/ui'
import type { BlendResult } from '@/lib/types'
import { cn } from '@/lib/utils'

const KIND_PREFIX = { genre: '', tag: '#', style: '✨ ' } as const

/** "DNA do casal": o que só um tem, o que os dois têm em comum, o que só o outro tem. */
export function DnaPanel({ result }: { result: BlendResult }) {
  const [a, b] = result.refs
  const [onlyA = [], onlyB = []] = result.dna.perRef
  const shared = result.dna.shared

  return (
    <section aria-label="DNA do cruzamento" className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)]">
      <Side title={`Só em ${a.title}`} tone="a">
        {onlyA.length ? (
          onlyA.map((c) => (
            <Chip key={c.label} tone="a">
              {KIND_PREFIX[c.kind]}
              {c.label}
            </Chip>
          ))
        ) : (
          <span className="text-xs text-subtle">Tudo dele está em comum 😮</span>
        )}
      </Side>

      <div className="relative overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-b from-gold/15 to-gold/5 p-4 text-center">
        <p className="flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-gold">
          <Heart className="h-3.5 w-3.5 fill-gold" /> Em comum
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {shared.length ? (
            shared.map((c) => (
              <Chip key={c.label} tone="all">
                {KIND_PREFIX[c.kind]}
                {c.label}
              </Chip>
            ))
          ) : (
            <p className="text-sm text-muted">
              Nada em comum… <span className="italic">os opostos se atraem!</span> O algoritmo vai buscar pontes entre os dois.
            </p>
          )}
        </div>
      </div>

      <Side title={`Só em ${b.title}`} tone="b">
        {onlyB.length ? (
          onlyB.map((c) => (
            <Chip key={c.label} tone="b">
              {KIND_PREFIX[c.kind]}
              {c.label}
            </Chip>
          ))
        ) : (
          <span className="text-xs text-subtle">Tudo dele está em comum 😮</span>
        )}
      </Side>
    </section>
  )
}

function Side({ title, tone, children }: { title: string; tone: 'a' | 'b'; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'glass rounded-3xl p-4',
        tone === 'a' ? 'border-side-a/30 bg-gradient-to-br from-side-a/10' : 'border-side-b/30 bg-gradient-to-bl from-side-b/10',
      )}
    >
      <p className={cn('truncate text-xs font-bold uppercase tracking-[0.15em]', tone === 'a' ? 'text-side-a' : 'text-side-b')}>
        {title}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}
