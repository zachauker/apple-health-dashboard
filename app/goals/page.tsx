'use client'

import { useEffect, useState, useCallback } from 'react'
import { usePeriod } from '@/hooks/use-period'
import { GoalCard } from '@/components/goals/goal-card'
import { AddGoalDialog } from '@/components/goals/add-goal-dialog'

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

export default function GoalsPage() {
  const { period } = usePeriod()
  const year = /^\d{4}$/.test(period) ? parseInt(period) : new Date().getFullYear()
  const [goals, setGoals] = useState<GoalWithProgress[]>([])

  const load = useCallback(() => {
    fetch(`/api/goals?year=${year}`).then(r => r.json()).then(d => setGoals(d.goals ?? []))
  }, [year])

  useEffect(() => { load() }, [load])

  async function handleDelete(id: string) {
    await fetch(`/api/goals?id=${id}`, { method: 'DELETE' })
    load()
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{year} Goals</h1>
        <AddGoalDialog year={year} onAdded={load} />
      </div>
      {!goals.length && (
        <p className="text-muted-foreground text-sm">No goals set for {year}. Add one to start tracking.</p>
      )}
      <div className="space-y-4">
        {goals.map(g => <GoalCard key={g.id} goal={g} onDelete={handleDelete} />)}
      </div>
    </div>
  )
}
