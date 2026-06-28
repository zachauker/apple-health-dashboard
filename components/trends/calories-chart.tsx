'use client'

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import type { Workout } from '@/lib/supabase/types'

export function CaloriesChart({ workouts }: { workouts: Workout[] }) {
  const byWeek = new Map<string, number>()
  workouts.forEach(w => {
    const d = new Date(w.start_date)
    const mon = new Date(d)
    mon.setDate(d.getDate() - d.getDay() + 1)
    const key = mon.toISOString().slice(0, 10)
    byWeek.set(key, (byWeek.get(key) ?? 0) + (w.active_calories ?? 0))
  })
  const data = [...byWeek.entries()].sort().map(([week, cal]) => ({ week, cal: Math.round(cal) }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="week" tick={{ fontSize: 10 }} />
        <YAxis tick={{ fontSize: 11 }} />
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <Tooltip formatter={(v: any) => [`${v ?? ''} cal`, 'Active Calories']} />
        <Bar dataKey="cal" fill="#f97316" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
