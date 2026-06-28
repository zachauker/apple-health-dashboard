import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { ParsedWorkout, ParsedHRSample, ParsedSwimLap } from '@/workers/import.worker'

interface BatchPayload {
  workouts: ParsedWorkout[]
  hrSamples: ParsedHRSample[]
  swimLaps: ParsedSwimLap[]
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

  const body: BatchPayload = await req.json()
  const supabase = getSupabaseServerClient()

  // 1. Upsert workouts (strip gpx_path — not stored in DB)
  if (body.workouts.length > 0) {
    const rows = body.workouts.map(({ gpx_path: _, ...w }) => w)
    const { error } = await supabase.from('workouts').upsert(rows, {
      onConflict: 'start_date,workout_type,source_name',
      ignoreDuplicates: false,
    })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // 2. Fetch inserted workout IDs to link HR samples + swim laps
  const startDates = body.workouts.map(w => w.start_date)
  const { data: insertedWorkouts, error: fetchErr } = await supabase
    .from('workouts')
    .select('id,start_date,end_date')
    .in('start_date', startDates)

  if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 })

  const byStart = new Map((insertedWorkouts ?? []).map(w => [w.start_date, w]))

  // 3. Upsert HR samples — match by timestamp overlap
  if (body.hrSamples.length > 0) {
    const hrRows = body.hrSamples.flatMap(h => {
      const workout = [...byStart.values()].find(
        w => h.sampled_at >= w.start_date && h.sampled_at <= w.end_date
      )
      if (!workout) return []
      return [{ workout_id: workout.id, sampled_at: h.sampled_at, bpm: h.bpm }]
    })
    if (hrRows.length > 0) {
      const { error } = await supabase.from('heart_rate_samples').upsert(hrRows, {
        onConflict: 'workout_id,sampled_at',
        ignoreDuplicates: true,
      })
      if (error) console.error('[import/batch] HR upsert error:', error.message)
    }
  }

  // 4. Upsert swim laps — match by workout_start
  if (body.swimLaps.length > 0) {
    const lapRows = body.swimLaps.flatMap(l => {
      const workout = byStart.get(l.workout_start)
      if (!workout) return []
      return [{
        workout_id: workout.id,
        lap_number: l.lap_number,
        duration_seconds: l.duration_seconds,
        swolf_score: l.swolf_score,
        stroke_style: l.stroke_style,
      }]
    })
    if (lapRows.length > 0) {
      const { error } = await supabase.from('swim_laps').upsert(lapRows, {
        onConflict: 'workout_id,lap_number',
        ignoreDuplicates: true,
      })
      if (error) console.error('[import/batch] swim lap upsert error:', error.message)
    }
  }

  return NextResponse.json({ ok: true, inserted: body.workouts.length })
}
