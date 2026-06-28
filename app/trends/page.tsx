'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { usePeriod } from '@/hooks/use-period'
import { periodToDateRange } from '@/lib/utils/period'
import { PaceChart } from '@/components/trends/pace-chart'
import { HRChart } from '@/components/trends/hr-chart'
import { DistanceChart } from '@/components/trends/distance-chart'
import { CaloriesChart } from '@/components/trends/calories-chart'
import type { Workout } from '@/lib/supabase/types'
import { workoutTypeLabel } from '@/lib/utils/units'

const TYPES = [
  'HKWorkoutActivityTypeRunning',
  'HKWorkoutActivityTypeWalking',
  'HKWorkoutActivityTypeElliptical',
  'HKWorkoutActivityTypeTraditionalStrengthTraining',
  'HKWorkoutActivityTypeSwimming',
]

export default function TrendsPage() {
  const { period } = usePeriod()
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [typeFilter, setTypeFilter] = useState('HKWorkoutActivityTypeRunning')

  useEffect(() => {
    const { start, end } = periodToDateRange(period)
    fetch(`/api/workouts?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}&type=${typeFilter}&limit=500`)
      .then(r => r.json())
      .then(d => setWorkouts((d.data ?? []) as Workout[]))
  }, [period, typeFilter])

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Trends</h1>
        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          className="text-sm border border-border rounded-md px-2 py-1 bg-background"
        >
          {TYPES.map(t => <option key={t} value={t}>{workoutTypeLabel(t)}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-sm">Pace (min/mile)</CardTitle></CardHeader>
          <CardContent><PaceChart workouts={workouts} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Heart Rate</CardTitle></CardHeader>
          <CardContent><HRChart workouts={workouts} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Weekly Distance</CardTitle></CardHeader>
          <CardContent><DistanceChart workouts={workouts} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Weekly Calories</CardTitle></CardHeader>
          <CardContent><CaloriesChart workouts={workouts} /></CardContent>
        </Card>
      </div>
    </div>
  )
}
