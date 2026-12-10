import type { Metadata } from 'next'
import { Suspense } from 'react'
import { HeartHandshake } from 'lucide-react'
import { CruzarClient } from '@/components/cross/CruzarClient'
import { Container, HeartSpinner, PageHeader } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Cruzador de filmes',
  description: 'Escolham dois filmes e descubram o filme que mistura o melhor dos dois.',
}

export default function CruzarPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <HeartHandshake className="h-4 w-4" /> Cruzador
          </>
        }
        title={
          <>
            Se esses dois filmes tivessem um <span className="text-gradient italic">filho</span>…
          </>
        }
        subtitle="Escolham um filme cada um (ou dois que vocês amam). A gente mistura gênero, temas, estilo, época e origem e acha o que agrada os dois."
      />
      <Container>
        <Suspense fallback={<HeartSpinner label="Preparando o cupido…" />}>
          <CruzarClient />
        </Suspense>
      </Container>
    </>
  )
}
