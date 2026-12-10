'use client'

import { createContext, useContext } from 'react'
import type { SourceId } from '@/lib/types'

interface AppInfo {
  /** 'tmdb' = dados reais · 'demo' = catálogo de exemplo */
  mode: SourceId
  region: string
  /**
   * Sala ao vivo do casal: 'nuvem' = banco Upstash ligado · 'memoria' = só neste
   * computador (teste) · null = desligada (site na Vercel sem banco).
   */
  sync: 'nuvem' | 'memoria' | null
}

const AppContext = createContext<AppInfo>({ mode: 'demo', region: 'BR', sync: null })

export function AppProvider({ mode, region, sync, children }: AppInfo & { children: React.ReactNode }) {
  return <AppContext.Provider value={{ mode, region, sync }}>{children}</AppContext.Provider>
}

export function useApp(): AppInfo {
  return useContext(AppContext)
}
