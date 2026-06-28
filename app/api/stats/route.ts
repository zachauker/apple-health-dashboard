import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const start = searchParams.get('start')
  const end = searchParams.get('end')

  const supabase = getSupabaseServerClient()

  let query = supabase.from('workouts').select('workout_type,duration_seconds,distance_meters,active_calories,avg_speed_mps,start_date')
  if (start) query = query.gte('start_date', start)
  if (end) query = query.lte('start_date', end)

  const { data, error } = await query

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const runs = (data ?? []).filter(w => w.workout_type === 'HKWorkoutActivityTypeRunning')
  const totalDistanceMeters = runs.reduce((s, w) => s + (w.distance_meters ?? 0), 0)
  const totalCalories = (data ?? []).reduce((s, w) => s + (w.active_calories ?? 0), 0)
  const speedRuns = runs.filter(w => w.avg_speed_mps)
  const avgSpeedMps = speedRuns.length
    ? speedRuns.reduce((s, w) => s + (w.avg_speed_mps ?? 0), 0) / speedRuns.length
    : null

  // Streak: consecutive days with any workout, counting back from today
  const daySet = new Set((data ?? []).map(w => w.start_date.slice(0, 10)))
  let streak = 0
  const todayUtc = new Date().toISOString().slice(0, 10) // e.g. "2026-06-28"
  for (let i = 0; i < 365; i++) {
    const d = new Date(todayUtc)
    d.setUTCDate(d.getUTCDate() - i)
    const dateStr = d.toISOString().slice(0, 10)
    if (daySet.has(dateStr)) streak++
    else if (i > 0) break
  }

  return NextResponse.json({
    totalRuns: runs.length,
    totalDistanceMeters,
    totalCalories,
    avgSpeedMps,
    streak,
    totalWorkouts: (data ?? []).length,
  })
}
