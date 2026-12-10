import Link from 'next/link'
import { ArrowRight, Compass, Flame, HeartHandshake, LayoutGrid, Sparkles, WandSparkles } from 'lucide-react'
import { ForYouRow, TrendingRow } from '@/components/home/HomeRows'
import { MoodCard } from '@/components/home/MoodCard'
import { Flag } from '@/components/movie/Flag'
import { ButtonLink, Container, FloatingHearts, SectionHeader } from '@/components/ui'
import { FEATURED_COUNTRIES } from '@/data/countries'
import { MOODS } from '@/data/moods'

const FEATURES = [
  {
    href: '/cruzar',
    icon: HeartHandshake,
    title: 'Cruzador de filmes',
    text: 'Escolham um filme cada um. A gente mistura o DNA dos dois e acha o “filho” perfeito.',
    accent: 'from-rose-brand/30',
  },
  {
    href: '/match',
    icon: Flame,
    title: 'Modo Match',
    text: 'Cada um dá like nos filmes, sem espiar. Quando os dois curtirem, é match!',
    accent: 'from-gold/25',
  },
  {
    href: '/assistente',
    icon: WandSparkles,
    title: 'Me ajuda a escolher',
    text: 'Quatro perguntinhas sobre o clima de hoje e pronto: sugestões + roleta.',
    accent: 'from-lilac/30',
  },
  {
    href: '/parecidos',
    icon: Sparkles,
    title: 'Parecidos com…',
    text: 'Amaram um filme? Achem outros com a mesma vibe — explicando o porquê.',
    accent: 'from-rose-soft/25',
  },
  {
    href: '/explorar',
    icon: Compass,
    title: 'Explorar',
    text: 'Filtrem por streaming, gênero, país, década, nota, duração e tema.',
    accent: 'from-mint/20',
  },
  {
    href: '/categorias',
    icon: LayoutGrid,
    title: 'Climas e categorias',
    text: 'De “pra chorar abraçadinhos” a “suspense pra segurar a mão”.',
    accent: 'from-gold/20',
  },
]

export default function HomePage() {
  return (
    <>
      {/* ------------------------------- Hero ------------------------------- */}
      <section className="relative overflow-hidden">
        <FloatingHearts />
        <Container className="relative grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="animate-fade-up">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-rose-brand/30 bg-rose-brand/10 px-3 py-1 text-xs font-semibold text-rose-soft">
              🍿 Sessão a dois, sem meia hora rolando o catálogo
            </p>
            <h1 className="font-display text-5xl leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              O que vamos assistir hoje, <span className="text-gradient italic">amor</span>?
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Cruzem os gostos de vocês, descubram filmes novos pelo mundo e decidam juntos — filtrando pelos
              streamings que vocês têm.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/cruzar" size="lg">
                <HeartHandshake className="h-5 w-5" /> Cruzar dois filmes
              </ButtonLink>
              <ButtonLink href="/assistente" variant="glass" size="lg">
                <WandSparkles className="h-5 w-5" /> Me ajuda a escolher
              </ButtonLink>
              <ButtonLink href="/match" variant="outline" size="lg">
                <Flame className="h-5 w-5 text-gold" /> Modo Match
              </ButtonLink>
            </div>
          </div>
          <HeroArt />
        </Container>
      </section>

      <Container className="space-y-16">
        {/* ----------------------------- Recursos ----------------------------- */}
        <section>
          <SectionHeader title="Tudo pra noite de filme de vocês" subtitle="Escolham por onde começar" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ href, icon: Icon, title, text, accent }) => (
              <Link
                key={href}
                href={href}
                className={`glass group relative overflow-hidden rounded-3xl bg-gradient-to-br ${accent} to-transparent p-6 transition duration-300 hover:-translate-y-1 hover:border-rose-soft/30`}
              >
                <Icon className="h-7 w-7 text-rose-soft transition-transform duration-300 group-hover:scale-110" />
                <h3 className="mt-4 font-display text-xl">{title}</h3>
                <p className="mt-1.5 text-sm text-muted">{text}</p>
                <ArrowRight className="absolute right-5 top-6 h-5 w-5 text-subtle transition group-hover:translate-x-1 group-hover:text-rose-soft" />
              </Link>
            ))}
          </div>
        </section>

        <ForYouRow />
        <TrendingRow />

        {/* ------------------------------ Climas ------------------------------ */}
        <section>
          <SectionHeader
            title="Qual é o clima de hoje?"
            subtitle="Categorias pensadas pra date em casa"
            action={
              <Link href="/categorias" className="text-sm font-medium text-rose-soft hover:underline">
                Ver todas
              </Link>
            }
          />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {MOODS.slice(0, 8).map((m) => (
              <MoodCard key={m.slug} mood={m} />
            ))}
          </div>
        </section>

        {/* ---------------------------- Pelo mundo ---------------------------- */}
        <section>
          <SectionHeader title="Uma volta ao mundo sem sair do sofá" subtitle="Filmes por país de origem" />
          <div className="flex flex-wrap gap-2">
            {FEATURED_COUNTRIES.slice(0, 16).map((c) => (
              <Link
                key={c.code}
                href={`/explorar?paises=${c.code}&ordem=avaliacao`}
                className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm text-muted transition hover:border-rose-soft/40 hover:text-ink"
                title={c.vibe}
              >
                <Flag code={c.code} />
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      </Container>
    </>
  )
}

/** Ilustração do hero: dois filmes (A e B) se cruzando e formando um coração no meio. */
function HeroArt() {
  return (
    <div className="relative mx-auto hidden aspect-square w-full max-w-sm lg:block" aria-hidden="true">
      <div className="absolute left-0 top-1/2 h-64 w-64 -translate-y-1/2 rounded-full bg-side-a/25 ring-1 ring-side-a/50 backdrop-blur-sm" />
      <div className="absolute right-0 top-1/2 h-64 w-64 -translate-y-1/2 rounded-full bg-side-b/25 ring-1 ring-side-b/50 backdrop-blur-sm" />
      <div className="absolute left-[18%] top-[30%] rotate-[-8deg] rounded-xl bg-side-a/90 px-3 py-1.5 text-xs font-bold text-wine-950 shadow-xl">
        Seu filme
      </div>
      <div className="absolute right-[16%] top-[64%] rotate-[7deg] rounded-xl bg-side-b/90 px-3 py-1.5 text-xs font-bold text-wine-950 shadow-xl">
        Filme do amor
      </div>
      <div className="absolute left-1/2 top-1/2 grid h-24 w-24 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gold/90 text-4xl shadow-[0_0_60px_rgba(255,203,128,0.55)] animate-heartbeat">
        💞
      </div>
      <p className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap font-display text-lg italic text-gold">
        o filme dos dois
      </p>
    </div>
  )
}
