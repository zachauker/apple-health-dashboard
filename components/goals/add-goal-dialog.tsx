'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const METRICS = [
  { value: 'miles_run', label: 'Miles Run' },
  { value: 'workouts_completed', label: 'Workouts Completed' },
  { value: 'active_calories', label: 'Active Calories' },
  { value: 'active_minutes', label: 'Active Minutes' },
]

const TYPES = [
  { value: 'all', label: 'All types' },
  { value: 'HKWorkoutActivityTypeRunning', label: 'Running' },
  { value: 'HKWorkoutActivityTypeWalking', label: 'Walking' },
  { value: 'HKWorkoutActivityTypeElliptical', label: 'Elliptical' },
  { value: 'HKWorkoutActivityTypeTraditionalStrengthTraining', label: 'Strength' },
  { value: 'HKWorkoutActivityTypeSwimming', label: 'Swimming' },
]

export function AddGoalDialog({ year, onAdded }: { year: number; onAdded: () => void }) {
  const [open, setOpen] = useState(false)
  const [metric, setMetric] = useState('miles_run')
  const [target, setTarget] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')

  async function handleSubmit() {
    if (!target) return
    await fetch('/api/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        year,
        metric,
        target_value: parseFloat(target),
        workout_type_filter: typeFilter === 'all' ? null : typeFilter,
      }),
    })
    setOpen(false)
    setTarget('')
    setTypeFilter('all')
    onAdded()
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Add Goal</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add {year} Goal</DialogTitle></DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label>Metric</Label>
            <Select value={metric} onValueChange={setMetric}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{METRICS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Target</Label>
            <Input type="number" value={target} onChange={e => setTarget(e.target.value)} placeholder="e.g. 500" />
          </div>
          <div className="space-y-1.5">
            <Label>Workout Type (optional)</Label>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button className="w-full" onClick={handleSubmit} disabled={!target}>Save Goal</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
