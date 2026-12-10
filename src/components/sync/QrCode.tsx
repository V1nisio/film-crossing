'use client'

import { useEffect, useState } from 'react'

/**
 * QR code gerado no próprio aparelho (nada passa por serviço externo: o link da sala é o
 * "segredo" dela). A biblioteca só carrega quando o QR aparece na tela.
 */
export function QrCode({ value, label, className }: { value: string; label: string; className?: string }) {
  const [path, setPath] = useState<{ d: string; size: number } | null>(null)

  useEffect(() => {
    let alive = true
    import('uqr').then(({ encode }) => {
      if (!alive) return
      const { data, size } = encode(value, { ecc: 'M', border: 2 })
      let d = ''
      data.forEach((row, y) => row.forEach((on, x) => on && (d += `M${x} ${y}h1v1h-1z`)))
      setPath({ d, size })
    })
    return () => {
      alive = false
    }
  }, [value])

  return (
    <div className={className}>
      {path ? (
        // Fundo branco e módulos escuros: é o que as câmeras leem melhor.
        <svg viewBox={`0 0 ${path.size} ${path.size}`} role="img" aria-label={label} className="h-full w-full rounded-xl bg-white" shapeRendering="crispEdges">
          <path d={path.d} fill="#150910" />
        </svg>
      ) : (
        <div className="skeleton h-full w-full rounded-xl" aria-hidden="true" />
      )}
    </div>
  )
}
