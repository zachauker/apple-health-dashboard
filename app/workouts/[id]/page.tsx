import { notFound } from 'next/navigation'
import { StatsGrid } from '@/components/workouts/detail/stats-grid'
import { HRGraph } from '@/components/workouts/detail/hr-graph'
import { RouteMap } from '@/components/workouts/detail/route-map'
import { SwimLapsTable } from '@/components/workouts/detail/swim-laps-table'
import { RunningMechanics } from '@/components/workouts/detail/running-mechanics'
import { workoutTypeLabel } from '@/lib/utils/units'

export default async function WorkoutDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
  const res = await fetch(`${siteUrl}/api/workouts/${id}`, { cache: 'no-store' })
  if (!res.ok) return notFound()
  const { workout, hrSamples, swimLaps, route } = await res.json()

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div>
        <h1 className="text-xl font-bold">{workoutTypeLabel(workout.workout_type)}</h1>
        <p className="text-muted-foreground text-sm">{new Date(workout.start_date).toLocaleString()}</p>
      </div>
      <StatsGrid workout={workout} />
      {route.length > 0 && <RouteMap points={route} />}
      <HRGraph samples={hrSamples} startDate={workout.start_date} />
      <SwimLapsTable laps={swimLaps} />
      <RunningMechanics workout={workout} />
    </div>
  )
}
