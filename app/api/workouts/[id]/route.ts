import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = getSupabaseServerClient()

  const [workoutRes, hrRes, lapsRes, routeRes] = await Promise.all([
    supabase.from('workouts').select('*').eq('id', id).single(),
    supabase.from('heart_rate_samples').select('sampled_at,bpm').eq('workout_id', id).order('sampled_at'),
    supabase.from('swim_laps').select('*').eq('workout_id', id).order('lap_number'),
    supabase.from('workout_routes').select('latitude,longitude,altitude_m,recorded_at').eq('workout_id', id).order('recorded_at'),
  ])

  if (workoutRes.error) {
    const status = workoutRes.error.code === 'PGRST116' ? 404 : 500
    return NextResponse.json({ error: workoutRes.error.message }, { status })
  }

  return NextResponse.json({
    workout: workoutRes.data,
    hrSamples: hrRes.data ?? [],
    swimLaps: lapsRes.data ?? [],
    route: routeRes.data ?? [],
  })
}
