'use client'

import { usePeriod } from '@/hooks/use-period'
import { cn } from '@/lib/utils'
import { useEffect, useState } from 'react'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { Workout } from '@/lib/supabase/types'

export function PeriodSelector() {
  const { period, setPeriod } = usePeriod()
  const [years, setYears] = useState<number[]>([])

  useEffect(() => {
    getSupabaseClient()
      .from('workouts')
      .select('start_date')
      .order('start_date', { ascending: true })
      .limit(1)
      .then(({ data }) => {
        if (!data?.[0]) return
        const row = data[0] as Pick<Workout, 'start_date'>
        const earliest = new Date(row.start_date).getFullYear()
        const current = new Date().getFullYear()
        const ys: number[] = []
        for (let y = current; y >= earliest; y--) ys.push(y)
        setYears(ys)
      })
  }, [])

  const FIXED = [
    { value: 'week', label: 'This Week' },
    { value: 'month', label: 'This Month' },
  ]

  return (
    <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-card">
      <span className="text-xs text-muted-foreground font-medium">Period:</span>
      <div className="flex gap-1.5 flex-wrap">
        {FIXED.map(f => (
          <button
            key={f.value}
            onClick={() => setPeriod(f.value)}
            className={cn(
              'px-3 py-1 rounded-full text-xs font-medium border transition-colors',
              period === f.value
                ? 'bg-primary text-primary-foreground border-transparent'
                : 'bg-background text-muted-foreground border-border hover:bg-accent'
            )}
          >
            {f.label}
          </button>
        ))}
        {years.map(y => (
          <button
            key={y}
            onClick={() => setPeriod(String(y))}
            className={cn(
              'px-3 py-1 rounded-full text-xs font-medium border transition-colors',
              period === String(y)
                ? 'bg-primary text-primary-foreground border-transparent'
                : 'bg-background text-muted-foreground border-border hover:bg-accent'
            )}
          >
            {y}
          </button>
        ))}
      </div>
    </div>
  )
}
