import type { Metadata } from 'next'
import { Gift } from 'lucide-react'
import { ParaVocesClient } from '@/components/foryou/ParaVocesClient'
import { Container, PageHeader } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Feito pra vocês',
  description: 'Recomendações que aprendem o gosto de cada um e procuram o que agrada aos dois.',
}

export default function ParaVocesPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <Gift className="h-4 w-4" /> Feito pra vocês
          </>
        }
        title={
          <>
            O algoritmo <span className="text-gradient italic">de vocês dois</span>
          </>
        }
        subtitle="Ele aprende com os corações, a lista e o Match de cada um — e procura o que agrada aos dois."
      />
      <Container>
        <ParaVocesClient />
      </Container>
    </>
  )
}
