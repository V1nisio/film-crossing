import Link from 'next/link'
import { FlaskConical } from 'lucide-react'

export function DemoBanner() {
  return (
    <div className="relative z-50 border-b border-gold/20 bg-gold/10 px-4 py-2 text-center text-xs text-gold sm:text-[13px]">
      <FlaskConical className="mr-1.5 inline h-3.5 w-3.5 -translate-y-px" />
      <strong className="font-semibold">Modo demonstração:</strong> catálogo de exemplo com ~70 filmes e streamings
      fictícios.{' '}
      <Link href="/ajustes#dados-reais" className="font-semibold underline underline-offset-2 hover:text-white">
        Ligar dados reais do TMDB
      </Link>
    </div>
  )
}
