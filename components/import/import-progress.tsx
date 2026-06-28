import { Progress } from '@/components/ui/progress'

export interface ImportStatus {
  phase: string
  count: number
  total: number
  done: boolean
  error: string | null
}

export function ImportProgress({ status }: { status: ImportStatus }) {
  const pct = status.total > 0 ? Math.round((status.count / status.total) * 100) : 0

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span className="capitalize">{status.phase.replace(/_/g, ' ')}</span>
        <span className="text-muted-foreground">{status.count.toLocaleString()} / {status.total.toLocaleString()}</span>
      </div>
      <Progress value={pct} className="h-2" />
      {status.error && <p className="text-sm text-red-500">{status.error}</p>}
      {status.done && !status.error && <p className="text-sm text-green-500">Import complete — {status.count.toLocaleString()} workouts processed.</p>}
    </div>
  )
}
