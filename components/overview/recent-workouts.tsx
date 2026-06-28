'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { Workout } from '@/lib/supabase/types'
import { workoutTypeLabel, metersToMiles, secondsToHms } from '@/lib/utils/units'

export function RecentWorkouts() {
  const [workouts, setWorkouts] = useState<Workout[]>([])

  useEffect(() => {
    getSupabaseClient()
      .from('workouts')
      .select('*')
      .order('start_date', { ascending: false })
      .limit(10)
      .then(({ data }) => setWorkouts((data ?? []) as Workout[]))
  }, [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">Recent Workouts</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ul className="divide-y divide-border">
          {workouts.map(w => (
            <li key={w.id}>
              <Link href={`/workouts/${w.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-accent transition-colors">
                <div>
                  <p className="text-sm font-medium">{workoutTypeLabel(w.workout_type)}</p>
                  <p className="text-xs text-muted-foreground">{new Date(w.start_date).toLocaleDateString()}</p>
                </div>
                <div className="text-right">
                  {w.distance_meters && <p className="text-sm font-medium">{metersToMiles(w.distance_meters).toFixed(2)} mi</p>}
                  {w.duration_seconds && <p className="text-xs text-muted-foreground">{secondsToHms(w.duration_seconds)}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
