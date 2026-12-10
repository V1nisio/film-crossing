import type { Metadata } from 'next'
import { Flame } from 'lucide-react'
import { MatchClient } from '@/components/match/MatchClient'
import { Container, PageHeader } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Modo Match',
  description: 'Cada um vota nos filmes sem espiar. Quando os dois curtem, é match!',
}

export default function MatchPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <Flame className="h-4 w-4" /> Modo Match
          </>
        }
        title={
          <>
            Deu <span className="text-gradient italic">match</span> no filme?
          </>
        }
        subtitle="Cada um vota sozinho no mesmo celular. No final, a gente mostra os filmes que os dois querem ver."
      />
      <Container>
        <MatchClient />
      </Container>
    </>
  )
}
