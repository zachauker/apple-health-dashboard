'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { usePeriod } from '@/hooks/use-period'
import type { Goal } from '@/lib/supabase/types'

interface GoalWithProgress extends Goal {
  current: number
  projected: number
  onPace: boolean
}

export function GoalMiniBars() {
  const { period } = usePeriod()
  const year = /^\d{4}$/.test(period) ? parseInt(period) : new Date().getFullYear()
  const [goals, setGoals] = useState<GoalWithProgress[]>([])

  useEffect(() => {
    fetch(`/api/goals?year=${year}`).then(r => r.json()).then(d => setGoals(d.goals ?? []))
  }, [year])

  if (!goals.length) return null

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-sm font-semibold">{year} Goals</CardTitle>
        <Link href="/goals" className="text-xs text-primary hover:underline">View all</Link>
      </CardHeader>
      <CardContent className="space-y-3">
        {goals.map(g => (
          <div key={g.id}>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium capitalize">{g.metric.replace(/_/g, ' ')}</span>
              <span className="text-muted-foreground">{Math.round(g.current).toLocaleString()} / {g.target_value.toLocaleString()}</span>
            </div>
            <Progress value={Math.min(100, (g.current / g.target_value) * 100)} className="h-1.5" />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
