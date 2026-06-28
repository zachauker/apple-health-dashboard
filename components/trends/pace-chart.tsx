'use client'

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { formatPace, mpsToMinPerMile } from '@/lib/utils/units'
import type { Workout } from '@/lib/supabase/types'

export function PaceChart({ workouts }: { workouts: Workout[] }) {
  const data = workouts
    .filter(w => w.avg_speed_mps && w.avg_speed_mps > 0)
    .map(w => ({
      date: new Date(w.start_date).toLocaleDateString(),
      pace: mpsToMinPerMile(w.avg_speed_mps!),
    }))

  if (!data.length) return <p className="text-sm text-muted-foreground">No pace data</p>

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
        <YAxis reversed tickFormatter={formatPace} domain={['auto', 'auto']} tick={{ fontSize: 11 }} />
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <Tooltip formatter={(v: any) => [typeof v === 'number' ? formatPace(v) : String(v ?? ''), 'Pace']} />
        <Line type="monotone" dataKey="pace" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}
