'use client'

import { createContext, useContext, useState, ReactNode } from 'react'
import type { Period } from '@/lib/utils/period'

interface PeriodContextValue {
  period: Period
  setPeriod: (p: Period) => void
}

const PeriodContext = createContext<PeriodContextValue | null>(null)

export function PeriodProvider({ children }: { children: ReactNode }) {
  const [period, setPeriod] = useState<Period>(String(new Date().getFullYear()))
  return (
    <PeriodContext.Provider value={{ period, setPeriod }}>
      {children}
    </PeriodContext.Provider>
  )
}

export function usePeriodContext() {
  const ctx = useContext(PeriodContext)
  if (!ctx) throw new Error('usePeriodContext must be used inside PeriodProvider')
  return ctx
}
