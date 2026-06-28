import type { Workout } from '@/lib/supabase/types'
import { metersToMiles, mpsToMinPerMile, formatPace, secondsToHms } from '@/lib/utils/units'

export function StatsGrid({ workout: w }: { workout: Workout }) {
  const stats = [
    { label: 'Distance', value: w.distance_meters ? `${metersToMiles(w.distance_meters).toFixed(2)} mi` : null },
    { label: 'Duration', value: w.duration_seconds ? secondsToHms(w.duration_seconds) : null },
    { label: 'Avg Pace', value: w.avg_speed_mps ? `${formatPace(mpsToMinPerMile(w.avg_speed_mps))} /mi` : null },
    { label: 'Avg HR', value: w.avg_heart_rate ? `${Math.round(w.avg_heart_rate)} bpm` : null },
    { label: 'Max HR', value: w.max_heart_rate ? `${Math.round(w.max_heart_rate)} bpm` : null },
    { label: 'Calories', value: w.active_calories ? `${Math.round(w.active_calories)} cal` : null },
    { label: 'Elevation', value: w.elevation_gain_m ? `${Math.round(w.elevation_gain_m)} m` : null },
    { label: 'Steps', value: w.step_count ? w.step_count.toLocaleString() : null },
  ].filter(s => s.value !== null)

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {stats.map(s => (
        <div key={s.label} className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">{s.label}</p>
          <p className="text-xl font-bold mt-1">{s.value}</p>
        </div>
      ))}
    </div>
  )
}
