import { Suspense } from 'react'
import { HeaderActions } from './HeaderActions'
import { Logo } from './Logo'
import { DesktopNav, DesktopNavActive, MobileTabs, MobileTabsActive } from './NavLinks'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-wine-900/75 backdrop-blur-xl">
      <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo />
        {/* O destaque do link ativo depende da URL: fica dentro de Suspense para não travar a página estática. */}
        <Suspense fallback={<DesktopNav />}>
          <DesktopNavActive />
        </Suspense>
        <HeaderActions />
      </div>
    </header>
  )
}

export function MobileTabBar() {
  return (
    <Suspense fallback={<MobileTabs />}>
      <MobileTabsActive />
    </Suspense>
  )
}
