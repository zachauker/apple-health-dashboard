'use client'

import { useEffect, useState } from 'react'
import { LineChart, Line, ResponsiveContainer, Tooltip } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getSupabaseClient } from '@/lib/supabase/client'
import { mpsToMinPerMile, formatPace } from '@/lib/utils/units'

export function PaceSparkline() {
  const [data, setData] = useState<{ date: string; pace: number }[]>([])

  useEffect(() => {
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    getSupabaseClient()
      .from('workouts')
      .select('start_date,avg_speed_mps')
      .eq('workout_type', 'HKWorkoutActivityTypeRunning')
      .gte('start_date', thirtyDaysAgo.toISOString())
      .not('avg_speed_mps', 'is', null)
      .order('start_date')
      .then(({ data: rows }) => {
        setData(
          ((rows ?? []) as { start_date: string; avg_speed_mps: number }[]).map(r => ({
            date: new Date(r.start_date).toLocaleDateString(),
            pace: mpsToMinPerMile(r.avg_speed_mps),
          }))
        )
      })
  }, [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">Pace — Last 30 Days (Running)</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={80}>
          <LineChart data={data}>
            <Line type="monotone" dataKey="pace" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            <Tooltip formatter={(v: any) => (typeof v === 'number' ? formatPace(v) : String(v ?? ''))} labelFormatter={l => String(l)} />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
