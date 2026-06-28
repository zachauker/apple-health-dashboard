'use client'

import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { usePeriod } from '@/hooks/use-period'
import { periodToDateRange } from '@/lib/utils/period'
import { WorkoutsTable } from '@/components/workouts/workouts-table'
import type { Workout } from '@/lib/supabase/types'
import { workoutTypeLabel } from '@/lib/utils/units'
import { Button } from '@/components/ui/button'

const TYPES = [
  'HKWorkoutActivityTypeRunning',
  'HKWorkoutActivityTypeWalking',
  'HKWorkoutActivityTypeElliptical',
  'HKWorkoutActivityTypeTraditionalStrengthTraining',
  'HKWorkoutActivityTypeSwimming',
]

export default function WorkoutsPage() {
  const { period } = usePeriod()
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [typeFilter, setTypeFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [total, setTotal] = useState(0)
  const LIMIT = 50

  useEffect(() => {
    setOffset(0)
  }, [period, typeFilter])

  useEffect(() => {
    const { start, end } = periodToDateRange(period)
    const params = new URLSearchParams({ start, end, limit: String(LIMIT), offset: String(offset) })
    if (typeFilter) params.set('type', typeFilter)
    fetch(`/api/workouts?${params}`)
      .then(r => r.json())
      .then(d => { setWorkouts((d.data ?? []) as Workout[]); setTotal(d.count ?? 0) })
  }, [period, typeFilter, offset])

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">
          Workouts <span className="text-muted-foreground font-normal text-base">({total})</span>
        </h1>
        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          className="text-sm border border-border rounded-md px-2 py-1 bg-background"
        >
          <option value="">All Types</option>
          {TYPES.map(t => <option key={t} value={t}>{workoutTypeLabel(t)}</option>)}
        </select>
      </div>
      <Card className="overflow-hidden">
        <WorkoutsTable workouts={workouts} />
      </Card>
      <div className="flex justify-between items-center text-sm text-muted-foreground">
        <span>Showing {offset + 1}–{Math.min(offset + LIMIT, total)} of {total}</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(o => Math.max(0, o - LIMIT))}>Previous</Button>
          <Button variant="outline" size="sm" disabled={offset + LIMIT >= total} onClick={() => setOffset(o => o + LIMIT)}>Next</Button>
        </div>
      </div>
    </div>
  )
}
