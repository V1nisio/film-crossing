'use client'

import { createContext, useContext } from 'react'
import type { SourceId } from '@/lib/types'

interface AppInfo {
  /** 'tmdb' = dados reais · 'demo' = catálogo de exemplo */
  mode: SourceId
  region: string
}

const AppContext = createContext<AppInfo>({ mode: 'demo', region: 'BR' })

export function AppProvider({ mode, region, children }: AppInfo & { children: React.ReactNode }) {
  return <AppContext.Provider value={{ mode, region }}>{children}</AppContext.Provider>
}

export function useApp(): AppInfo {
  return useContext(AppContext)
}
