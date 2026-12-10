import type { Metadata } from 'next'
import { Settings } from 'lucide-react'
import { AjustesClient } from '@/components/settings/AjustesClient'
import { Container, PageHeader } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Ajustes',
  description: 'Streamings do casal, preferências e configuração dos dados.',
}

export default function AjustesPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <Settings className="h-4 w-4" /> Ajustes
          </>
        }
        title="Do jeitinho de vocês"
        subtitle="Escolham os streamings que vocês têm e ajustem as preferências."
      />
      <Container>
        <AjustesClient />
      </Container>
    </>
  )
}
