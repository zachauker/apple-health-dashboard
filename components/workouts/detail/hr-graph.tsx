'use client'

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import type { HeartRateSample } from '@/lib/supabase/types'

export function HRGraph({ samples, startDate }: { samples: HeartRateSample[]; startDate: string }) {
  if (!samples.length) return null
  const start = new Date(startDate).getTime()
  const data = samples.map(s => ({
    min: Math.round((new Date(s.sampled_at).getTime() - start) / 60000),
    bpm: s.bpm,
  }))

  return (
    <div>
      <h3 className="text-sm font-semibold mb-3">Heart Rate</h3>
      <ResponsiveContainer width="100%" height={160}>
        <AreaChart data={data}>
          <XAxis dataKey="min" unit="m" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} unit=" bpm" domain={['auto', 'auto']} />
          <Tooltip formatter={(v: number) => [`${v} bpm`, 'HR']} labelFormatter={(l: number) => `${l} min`} />
          <Area type="monotone" dataKey="bpm" stroke="#ef4444" fill="#ef444420" strokeWidth={1.5} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
