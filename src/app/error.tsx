'use client'

import { useEffect } from 'react'
import { buttonClasses, ButtonLink, Container } from '@/components/ui'

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <Container className="flex flex-col items-center py-24 text-center">
      <p className="text-7xl" aria-hidden="true">
        🎞️
      </p>
      <h1 className="mt-6 font-display text-4xl">O filme travou…</h1>
      <p className="mt-3 max-w-md text-muted">
        Algo deu errado ao carregar esta página. Pode ser instabilidade momentânea na fonte de dados — tentem de novo em
        instantes.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => retry()} className={buttonClasses('love', 'md')}>
          Tentar de novo
        </button>
        <ButtonLink href="/" variant="glass">
          Voltar ao início
        </ButtonLink>
      </div>
    </Container>
  )
}
