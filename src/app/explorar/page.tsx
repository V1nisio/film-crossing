import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Compass } from 'lucide-react'
import { ExplorarClient } from '@/components/explore/ExplorarClient'
import { Container, GridSkeleton, PageHeader } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Explorar',
  description: 'Filtrem filmes por streaming, gênero, país, época, nota, duração e tema.',
}

export default function ExplorarPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <Compass className="h-4 w-4" /> Explorar
          </>
        }
        title={
          <>
            Garimpando o <span className="text-gradient italic">próximo favorito</span>
          </>
        }
        subtitle="Combinem streaming, gênero, país, época, nota, duração e temas. Toquem no coração pra guardar na lista de vocês."
      />
      <Container>
        <Suspense fallback={<GridSkeleton />}>
          <ExplorarClient />
        </Suspense>
      </Container>
    </>
  )
}
