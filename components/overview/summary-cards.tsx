'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { usePeriod } from '@/hooks/use-period'
import { periodToDateRange } from '@/lib/utils/period'
import { metersToMiles, mpsToMinPerMile, formatPace } from '@/lib/utils/units'

interface Stats {
  totalRuns: number
  totalDistanceMeters: number
  totalCalories: number
  avgSpeedMps: number | null
  streak: number
  totalWorkouts: number
}

export function SummaryCards() {
  const { period } = usePeriod()
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    const { start, end } = periodToDateRange(period)
    fetch(`/api/stats?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`)
      .then(r => r.json())
      .then(setStats)
  }, [period])

  if (!stats) return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {[...Array(4)].map((_, i) => <Card key={i} className="animate-pulse h-24" />)}
    </div>
  )

  const miles = metersToMiles(stats.totalDistanceMeters)
  const pace = stats.avgSpeedMps ? formatPace(mpsToMinPerMile(stats.avgSpeedMps)) : '—'

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard title="Runs" value={String(stats.totalRuns)} sub="this period" />
      <StatCard title="Distance" value={`${miles.toFixed(1)} mi`} sub="running" />
      <StatCard title="Avg Pace" value={pace} sub="min/mile" />
      <StatCard title="Streak" value={`${stats.streak}d`} sub="consecutive days" />
    </div>
  )
}

function StatCard({ title, value, sub }: { title: string; value: string; sub: string }) {
  return (
    <Card>
      <CardHeader className="pb-1 pt-4 px-4">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{title}</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </CardContent>
    </Card>
  )
}
