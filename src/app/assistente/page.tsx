import type { Metadata } from 'next'
import { Suspense } from 'react'
import { WandSparkles } from 'lucide-react'
import { AssistenteClient } from '@/components/assistant/AssistenteClient'
import { Container, HeartSpinner, PageHeader } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Me ajuda a escolher',
  description: 'Quatro perguntas rápidas e sugestões de filme para hoje, com roleta para decidir.',
}

export default function AssistentePage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <WandSparkles className="h-4 w-4" /> Me ajuda a escolher
          </>
        }
        title={
          <>
            Sem ideia do que ver? <span className="text-gradient italic">Deixa comigo.</span>
          </>
        }
        subtitle="Quatro perguntinhas e eu separo sugestões — e, se ainda assim ficar difícil, a roleta decide."
      />
      <Container>
        <Suspense fallback={<HeartSpinner />}>
          <AssistenteClient />
        </Suspense>
      </Container>
    </>
  )
}
