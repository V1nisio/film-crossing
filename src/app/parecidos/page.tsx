import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Sparkles } from 'lucide-react'
import { ParecidosClient } from '@/components/cross/ParecidosClient'
import { Container, HeartSpinner, PageHeader } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Filmes parecidos',
  description: 'Escolham um filme de referência e achem outros com a mesma vibe.',
}

export default function ParecidosPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <Sparkles className="h-4 w-4" /> Filme de referência
          </>
        }
        title={
          <>
            Mais filmes com <span className="text-gradient italic">essa vibe</span>
          </>
        }
        subtitle="Amaram um filme? Escolham ele aqui e descubram parecidos — com a explicação de cada escolha."
      />
      <Container>
        <Suspense fallback={<HeartSpinner />}>
          <ParecidosClient />
        </Suspense>
      </Container>
    </>
  )
}
