import type { Metadata } from 'next'
import Link from 'next/link'
import { LayoutGrid } from 'lucide-react'
import { MoodCard } from '@/components/home/MoodCard'
import { Container, PageHeader, SectionHeader } from '@/components/ui'
import { GENRES } from '@/data/genres'
import { MOODS } from '@/data/moods'

export const metadata: Metadata = {
  title: 'Categorias',
  description: 'Climas pensados para date em casa e todos os gêneros de filme.',
}

export default function CategoriasPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <LayoutGrid className="h-4 w-4" /> Categorias
          </>
        }
        title={
          <>
            Qual é o <span className="text-gradient italic">clima</span> de hoje?
          </>
        }
        subtitle="Categorias montadas para noites a dois — e, mais abaixo, todos os gêneros."
      />
      <Container className="space-y-14">
        <section className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {MOODS.map((m) => (
            <MoodCard key={m.slug} mood={m} className="min-h-40" />
          ))}
        </section>

        <section>
          <SectionHeader title="Por gênero" subtitle="Clássico, mas funciona" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {GENRES.filter((g) => g.id !== 10770).map((g) => (
              <Link
                key={g.id}
                href={`/explorar?generos=${g.id}&ordem=avaliacao`}
                className="group relative overflow-hidden rounded-2xl p-4 ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:ring-white/25"
                style={{ background: `linear-gradient(140deg, ${g.colors[0]}cc, ${g.colors[1]}cc)` }}
              >
                <span className="text-2xl transition-transform duration-300 group-hover:scale-110 inline-block" aria-hidden="true">
                  {g.emoji}
                </span>
                <span className="mt-2 block text-sm font-semibold text-white">{g.name}</span>
              </Link>
            ))}
          </div>
        </section>
      </Container>
    </>
  )
}
