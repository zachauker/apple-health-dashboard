'use client'

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { metersToMiles } from '@/lib/utils/units'
import type { Workout } from '@/lib/supabase/types'

export function DistanceChart({ workouts }: { workouts: Workout[] }) {
  const byWeek = new Map<string, number>()
  workouts.forEach(w => {
    const d = new Date(w.start_date)
    const mon = new Date(d)
    mon.setDate(d.getDate() - d.getDay() + 1)
    const key = mon.toISOString().slice(0, 10)
    byWeek.set(key, (byWeek.get(key) ?? 0) + (w.distance_meters ?? 0))
  })
  const data = [...byWeek.entries()].sort().map(([week, m]) => ({
    week,
    miles: parseFloat(metersToMiles(m).toFixed(2)),
  }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="week" tick={{ fontSize: 10 }} />
        <YAxis tick={{ fontSize: 11 }} unit=" mi" />
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <Tooltip formatter={(v: any) => [`${v ?? ''} mi`, 'Distance']} />
        <Bar dataKey="miles" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
