import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Wifi } from 'lucide-react'
import { ConectarClient } from '@/components/sync/ConectarClient'
import { Container, HeartSpinner, PageHeader } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Entrar na sala do casal',
  description: 'Conectem os dois celulares: as listas de filmes ficam iguais e atualizam ao vivo.',
}

export default function ConectarPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <Wifi className="h-4 w-4" /> Sala do casal
          </>
        }
        title={
          <>
            Bora <span className="text-gradient italic">conectar</span>?
          </>
        }
        subtitle="Com os dois celulares na mesma sala, as listas ficam iguais e se atualizam sozinhas."
      />
      <Container>
        <Suspense fallback={<HeartSpinner label="Abrindo a sala…" />}>
          <ConectarClient />
        </Suspense>
      </Container>
    </>
  )
}
