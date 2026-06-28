'use client'

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import type { Workout } from '@/lib/supabase/types'

export function HRChart({ workouts }: { workouts: Workout[] }) {
  const data = workouts
    .filter(w => w.avg_heart_rate)
    .map(w => ({
      date: new Date(w.start_date).toLocaleDateString(),
      avg: Math.round(w.avg_heart_rate!),
      max: w.max_heart_rate ? Math.round(w.max_heart_rate) : undefined,
    }))

  if (!data.length) return <p className="text-sm text-muted-foreground">No heart rate data</p>

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} unit=" bpm" />
        <Tooltip />
        <Line type="monotone" dataKey="avg" name="Avg HR" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="max" name="Max HR" stroke="#ef4444" strokeWidth={1} dot={false} strokeDasharray="4 2" />
      </LineChart>
    </ResponsiveContainer>
  )
}
