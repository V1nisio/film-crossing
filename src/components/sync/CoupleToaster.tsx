'use client'

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { couple, useCoupleState, type Toast } from '@/lib/client/couple'
import { PersonAvatar } from './People'

/**
 * Avisos "ao vivo" (ex.: "Vini adicionou Vidas Passadas em 💌 Queremos ver").
 * Fica montado em todas as páginas — e, por usar o estado do casal, também
 * mantém a sincronização rodando enquanto o app está aberto.
 */
export function CoupleToaster() {
  const { doc } = useCoupleState()
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(
    () =>
      couple.onToast((t) => {
        setToasts((list) => [...list.filter((x) => x.id !== t.id), t].slice(-3))
        window.setTimeout(() => setToasts((list) => list.filter((x) => x.id !== t.id)), 6500)
      }),
    [],
  )

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex flex-col items-center gap-2 px-4 md:bottom-6"
      aria-live="polite"
      role="status"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="glass-strong pointer-events-auto flex w-full max-w-md animate-pop-in items-center gap-3 rounded-2xl px-4 py-3 text-sm shadow-2xl shadow-black/50"
        >
          {t.who ? <PersonAvatar who={t.who} name={doc.names[t.who]} /> : <span aria-hidden="true">💌</span>}
          <p className="min-w-0 flex-1">{t.text}</p>
          <button
            type="button"
            onClick={() => setToasts((list) => list.filter((x) => x.id !== t.id))}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-subtle hover:bg-white/10 hover:text-ink"
            aria-label="Fechar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
