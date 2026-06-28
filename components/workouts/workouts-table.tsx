'use client'

import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { Workout } from '@/lib/supabase/types'
import { workoutTypeLabel, metersToMiles, secondsToHms, mpsToMinPerMile, formatPace } from '@/lib/utils/units'

export function WorkoutsTable({ workouts }: { workouts: Workout[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Distance</TableHead>
          <TableHead>Duration</TableHead>
          <TableHead>Pace</TableHead>
          <TableHead>Avg HR</TableHead>
          <TableHead>Calories</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {workouts.map(w => (
          <TableRow key={w.id} className="cursor-pointer hover:bg-accent">
            <TableCell>
              <Link href={`/workouts/${w.id}`} className="block">
                {new Date(w.start_date).toLocaleDateString()}
              </Link>
            </TableCell>
            <TableCell>{workoutTypeLabel(w.workout_type)}</TableCell>
            <TableCell>{w.distance_meters ? `${metersToMiles(w.distance_meters).toFixed(2)} mi` : '—'}</TableCell>
            <TableCell>{w.duration_seconds ? secondsToHms(w.duration_seconds) : '—'}</TableCell>
            <TableCell>{w.avg_speed_mps ? formatPace(mpsToMinPerMile(w.avg_speed_mps)) : '—'}</TableCell>
            <TableCell>{w.avg_heart_rate ? `${Math.round(w.avg_heart_rate)} bpm` : '—'}</TableCell>
            <TableCell>{w.active_calories ? `${Math.round(w.active_calories)} cal` : '—'}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
