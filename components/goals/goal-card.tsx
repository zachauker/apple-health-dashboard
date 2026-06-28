import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'

interface GoalWithProgress {
  id: string
  year: number
  metric: string
  target_value: number
  workout_type_filter: string | null
  current: number
  projected: number
  onPace: boolean
}

const METRIC_LABELS: Record<string, string> = {
  miles_run: 'Miles Run',
  workouts_completed: 'Workouts Completed',
  active_calories: 'Active Calories',
  active_minutes: 'Active Minutes',
}

const UNITS: Record<string, string> = {
  miles_run: 'mi',
  workouts_completed: '',
  active_calories: 'cal',
  active_minutes: 'min',
}

export function GoalCard({ goal, onDelete }: { goal: GoalWithProgress; onDelete: (id: string) => void }) {
  const pct = Math.min(100, (goal.current / goal.target_value) * 100)
  const unit = UNITS[goal.metric] ?? ''
  const fmt = (n: number) => `${Math.round(n).toLocaleString()}${unit ? ' ' + unit : ''}`

  return (
    <div className="bg-card border border-border rounded-lg p-5 space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-semibold">{METRIC_LABELS[goal.metric] ?? goal.metric}</p>
          {goal.workout_type_filter && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {goal.workout_type_filter.replace('HKWorkoutActivityType', '')}
            </p>
          )}
        </div>
        <Button variant="ghost" size="sm" className="text-muted-foreground h-7 px-2" onClick={() => onDelete(goal.id)}>
          ✕
        </Button>
      </div>
      <Progress value={pct} className="h-2" />
      <div className="flex justify-between text-sm">
        <span className="font-medium">{fmt(goal.current)} / {fmt(goal.target_value)}</span>
        <span className={goal.onPace ? 'text-green-500' : 'text-amber-500'}>
          {goal.onPace ? `On pace for ${fmt(goal.projected)}` : `Behind — projected ${fmt(goal.projected)}`}
        </span>
      </div>
    </div>
  )
}
