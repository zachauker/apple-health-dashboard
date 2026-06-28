import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { RoutePoint } from '@/workers/import.worker'

interface RoutePayload {
  gpxPath: string
  workoutStartDate: string
  points: RoutePoint[]
}

function isAuthorized(req: NextRequest): boolean {
  const apiKey = process.env.IMPORT_API_KEY
  if (!apiKey) return false
  return req.headers.get('authorization') === `Bearer ${apiKey}`
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { workoutStartDate, points }: RoutePayload = await req.json()
  const supabase = getSupabaseServerClient()

  const { data: workout } = await supabase
    .from('workouts')
    .select('id')
    .eq('start_date', workoutStartDate)
    .single()

  if (!workout) return NextResponse.json({ ok: true, skipped: true })

  const rows = points.map(p => ({
    workout_id: workout.id,
    latitude: p.latitude,
    longitude: p.longitude,
    altitude_m: p.altitude_m,
    recorded_at: p.recorded_at,
  }))

  const { error } = await supabase.from('workout_routes').upsert(rows, {
    onConflict: 'workout_id,recorded_at',
    ignoreDuplicates: true,
  })
  if (error) console.error('[import/routes] upsert error:', error.message)

  return NextResponse.json({ ok: true, inserted: rows.length })
}
