import type { Workout } from '@/lib/supabase/types'

export function RunningMechanics({ workout: w }: { workout: Workout }) {
  if (!w.avg_power_watts && !w.avg_stride_length_m) return null

  return (
    <div>
      <h3 className="text-sm font-semibold mb-3">Running Mechanics</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {w.avg_power_watts && (
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Avg Power</p>
            <p className="text-xl font-bold mt-1">{Math.round(w.avg_power_watts)} W</p>
          </div>
        )}
        {w.avg_stride_length_m && (
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Stride Length</p>
            <p className="text-xl font-bold mt-1">{(w.avg_stride_length_m * 100).toFixed(0)} cm</p>
          </div>
        )}
      </div>
    </div>
  )
}
