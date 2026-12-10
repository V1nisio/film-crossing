import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Bookmark } from 'lucide-react'
import { ListaClient } from '@/components/list/ListaClient'
import { Container, GridSkeleton, PageHeader } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Nossa lista',
  description: 'Os filmes que vocês querem ver e os que já viram juntos.',
}

export default function ListaPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <Bookmark className="h-4 w-4" /> Nossa lista
          </>
        }
        title={
          <>
            A lista <span className="text-gradient italic">do casal</span>
          </>
        }
        subtitle="Listas do casal: o que vocês querem ver, playlists temáticas e os já vistos — com a nota em corações de cada um."
      />
      <Container>
        <Suspense fallback={<GridSkeleton />}>
          <ListaClient />
        </Suspense>
      </Container>
    </>
  )
}
