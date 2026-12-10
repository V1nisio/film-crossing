import { ButtonLink, Container } from '@/components/ui'

export default function NotFound() {
  return (
    <Container className="flex flex-col items-center py-24 text-center">
      <p className="text-7xl" aria-hidden="true">
        💔
      </p>
      <h1 className="mt-6 font-display text-4xl">Esse filme saiu de cartaz</h1>
      <p className="mt-3 max-w-md text-muted">A página que vocês procuram não existe (ou o filme não foi encontrado).</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Voltar ao início</ButtonLink>
        <ButtonLink href="/explorar" variant="glass">
          Explorar filmes
        </ButtonLink>
      </div>
    </Container>
  )
}
