import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { ArrowLeft, Compass } from 'lucide-react'
import { DiscoverResults } from '@/components/explore/DiscoverResults'
import { PrefToggles } from '@/components/filters/PrefToggles'
import { MoodCard } from '@/components/home/MoodCard'
import { buttonClasses, Container, GridSkeleton, SectionHeader } from '@/components/ui'
import { MOOD_BY_SLUG, MOODS } from '@/data/moods'
import { filtersToQuery } from '@/lib/filters'

export function generateStaticParams() {
  return MOODS.map((m) => ({ slug: m.slug }))
}

export async function generateMetadata({ params }: PageProps<'/categorias/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const mood = MOOD_BY_SLUG.get(slug)
  return mood ? { title: mood.title, description: mood.description } : { title: 'Categoria' }
}

export default function MoodPage({ params }: PageProps<'/categorias/[slug]'>) {
  return (
    <Suspense
      fallback={
        <Container className="py-12">
          <GridSkeleton />
        </Container>
      }
    >
      <MoodView params={params} />
    </Suspense>
  )
}

async function MoodView({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const mood = MOOD_BY_SLUG.get(slug)
  if (!mood) notFound()
  const [c1, c2] = mood.colors
  const others = MOODS.filter((m) => m.slug !== mood.slug).slice(0, 4)

  return (
    <>
      <header className="relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-40"
          style={{ background: `radial-gradient(ellipse at 20% 0%, ${c1}, transparent 60%), radial-gradient(ellipse at 90% 30%, ${c2}, transparent 55%)` }}
          aria-hidden="true"
        />
        <Container className="relative pb-8 pt-8 sm:pt-12">
          <Link href="/categorias" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Categorias
          </Link>
          <div className="mt-4 flex items-start gap-4">
            <span className="text-6xl sm:text-7xl" aria-hidden="true">
              {mood.emoji}
            </span>
            <div>
              <h1 className="font-display text-4xl leading-tight tracking-tight sm:text-5xl">{mood.title}</h1>
              <p className="mt-2 max-w-2xl text-muted sm:text-lg">{mood.description}</p>
            </div>
          </div>
          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <PrefToggles />
            <Link href={`/explorar?${filtersToQuery(mood.filters)}`} className={buttonClasses('outline', 'sm', 'self-start')}>
              <Compass className="h-4 w-4 text-rose-soft" /> Ajustar filtros
            </Link>
          </div>
        </Container>
      </header>
      <Container className="space-y-16">
        <DiscoverResults filters={mood.filters} />
        <section>
          <SectionHeader title="Outros climas" />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {others.map((m) => (
              <MoodCard key={m.slug} mood={m} />
            ))}
          </div>
        </section>
      </Container>
    </>
  )
}
