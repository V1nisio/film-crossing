import Link from 'next/link'
import { Heart } from 'lucide-react'
import type { SourceId } from '@/lib/types'

export function SiteFooter({ mode }: { mode: SourceId }) {
  return (
    <footer className="mt-16 border-t border-white/[0.07] pb-28 pt-10 md:pb-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 text-sm text-subtle sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-md">
          <p className="flex items-center gap-1.5 font-display text-lg text-muted">
            Feito com <Heart className="h-4 w-4 fill-rose-brand text-rose-brand" /> para sessões a dois
          </p>
          <p className="mt-2 leading-relaxed">
            Projeto pessoal, sem fins comerciais. As listas ficam neste aparelho — e nos dois celulares, quando vocês
            conectam a sala do casal.
          </p>
        </div>
        <div className="max-w-md space-y-2 leading-relaxed md:text-right">
          {mode === 'tmdb' ? (
            <>
              <p>
                Este produto usa a API do TMDB, mas não é endossado nem certificado pelo{' '}
                <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer" className="text-muted underline-offset-2 hover:underline">
                  TMDB
                </a>
                .
              </p>
              <p>
                Dados de onde assistir fornecidos por{' '}
                <a href="https://www.justwatch.com" target="_blank" rel="noreferrer" className="text-muted underline-offset-2 hover:underline">
                  JustWatch
                </a>
                .
              </p>
            </>
          ) : (
            <p>
              Modo demonstração: catálogo de exemplo, sem pôsteres e com streamings fictícios.{' '}
              <Link href="/ajustes" className="text-muted underline underline-offset-2">
                Como ligar os dados reais
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </footer>
  )
}
