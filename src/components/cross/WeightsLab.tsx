'use client'

import { useState } from 'react'
import { FlaskConical, RotateCcw } from 'lucide-react'
import { DEFAULT_WEIGHTS, WEIGHT_INFO, parseWeights, serializeWeights, type Weights } from '@/lib/engine/weights'
import { buttonClasses } from '@/components/ui'

/**
 * Laboratório: ajuste os pesos do algoritmo e veja a lista mudar.
 * Ótimo para entender o que importa antes de criar um algoritmo próprio.
 */
export function WeightsLab({ value, onApply }: { value: string; onApply: (serialized: string) => void }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Weights>(() => ({ ...DEFAULT_WEIGHTS, ...parseWeights(value) }))
  const changed = serializeWeights(draft) !== value

  return (
    <div className="glass rounded-3xl">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-lilac" />
          <span>
            <span className="block font-semibold">Laboratório do algoritmo</span>
            <span className="block text-xs text-subtle">Mexa nos pesos e veja o ranking mudar{value ? ' · pesos personalizados ativos' : ''}</span>
          </span>
        </span>
        <span className="text-xs text-subtle">{open ? 'Fechar' : 'Abrir'}</span>
      </button>
      {open && (
        <div className="border-t border-white/10 px-5 pb-5 pt-4">
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {WEIGHT_INFO.map(({ key, label, hint, max }) => (
              <label key={key} className="block">
                <span className="flex items-baseline justify-between text-sm">
                  <span className="font-medium">{label}</span>
                  <span className="tabular-nums text-rose-soft">{draft[key].toFixed(2)}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={max}
                  step={0.01}
                  value={draft[key]}
                  onChange={(e) => setDraft((d) => ({ ...d, [key]: Number(e.target.value) }))}
                  className="love-range single mt-2 w-full"
                  style={{ '--fill': `${(draft[key] / max) * 100}%` } as React.CSSProperties}
                />
                <span className="mt-1 block text-xs text-subtle">{hint}</span>
              </label>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!changed}
              onClick={() => onApply(serializeWeights(draft))}
              className={buttonClasses('love', 'sm')}
            >
              Aplicar pesos
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft({ ...DEFAULT_WEIGHTS })
                onApply('')
              }}
              className={buttonClasses('ghost', 'sm')}
            >
              <RotateCcw className="h-4 w-4" /> Restaurar padrão
            </button>
          </div>
          <p className="mt-3 text-xs text-subtle">
            Os pesos padrão ficam em <code className="text-muted">src/lib/engine/weights.ts</code>. Gostou de uma combinação?
            Copie os valores para lá.
          </p>
        </div>
      )}
    </div>
  )
}
