import type { Metadata, Viewport } from 'next'
import { DM_Sans, Fraunces } from 'next/font/google'
import { preconnect } from 'react-dom'
import { AppProvider } from '@/components/AppProvider'
import { DemoBanner } from '@/components/layout/DemoBanner'
import { MobileTabBar, SiteHeader } from '@/components/layout/SiteHeader'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { CoupleToaster } from '@/components/sync/CoupleToaster'
import { config, currentSourceId } from '@/lib/config'
import { syncMode } from '@/lib/sync/store'
import './globals.css'

const display = Fraunces({
  variable: '--font-fraunces',
  subsets: ['latin'],
  style: ['normal', 'italic'],
})

const sans = DM_Sans({
  variable: '--font-dm-sans',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: {
    default: 'Film Crossing — filmes pra ver juntinhos',
    template: '%s · Film Crossing',
  },
  applicationName: 'Film Crossing',
  appleWebApp: { capable: true, title: 'Film Crossing', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
  description:
    'Cruzem os gostos de vocês, descubram filmes novos e decidam juntos o que assistir — com filtros por streaming, gênero, país e muito amor.',
}

export const viewport: Viewport = {
  themeColor: '#150910',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const mode = currentSourceId()
  // Pôsteres vêm da CDN do TMDB: abrir a conexão cedo acelera a primeira imagem no celular.
  if (mode === 'tmdb') preconnect('https://image.tmdb.org')
  return (
    <html lang="pt-BR" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans text-ink">
        <AppProvider mode={mode} region={config.region} sync={syncMode()}>
          {mode === 'demo' && <DemoBanner />}
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter mode={mode} />
          <MobileTabBar />
          <CoupleToaster />
        </AppProvider>
      </body>
    </html>
  )
}
