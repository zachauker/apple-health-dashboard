import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { RoutePoint } from '@/workers/import.worker'

interface RoutePayload {
  workoutStartDate: string
  points: RoutePoint[]
}

export async function POST(req: NextRequest) {
  let body: RoutePayload
  try { body = await req.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  if (!body?.workoutStartDate || !Array.isArray(body?.points)) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const supabase = getSupabaseServerClient()
  const { data: workout, error: lookupErr } = await supabase
    .from('workouts').select('id').eq('start_date', body.workoutStartDate).single()

  if (lookupErr && lookupErr.code !== 'PGRST116') {
    return NextResponse.json({ error: lookupErr.message }, { status: 500 })
  }
  if (!workout) return NextResponse.json({ ok: true, skipped: true })

  const rows = body.points.map(p => ({
    workout_id: workout.id,
    latitude: p.latitude,
    longitude: p.longitude,
    altitude_m: p.altitude_m,
    recorded_at: p.recorded_at,
  }))

  const { error } = await supabase.from('workout_routes').upsert(rows, { onConflict: 'workout_id,recorded_at', ignoreDuplicates: true })
  if (error) console.error('[proxy-routes] upsert error:', error.message)

  return NextResponse.json({ ok: true, inserted: rows.length })
}
