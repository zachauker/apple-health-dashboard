import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const year = parseInt(new URL(req.url).searchParams.get('year') ?? String(new Date().getFullYear()))
  const supabase = getSupabaseServerClient()

  const { data: goals, error } = await supabase.from('goals').select('*').eq('year', year)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const start = `${year}-01-01T00:00:00.000Z`
  const end = `${year}-12-31T23:59:59.999Z`

  const { data: workouts } = await supabase
    .from('workouts')
    .select('workout_type,distance_meters,active_calories,duration_seconds')
    .gte('start_date', start)
    .lte('start_date', end)

  const goalsWithProgress = (goals ?? []).map(goal => {
    const filtered = (workouts ?? []).filter(w =>
      !goal.workout_type_filter || w.workout_type === goal.workout_type_filter
    )

    let current = 0
    switch (goal.metric) {
      case 'miles_run':
        current = filtered.reduce((s, w) => s + (w.distance_meters ?? 0), 0) * 0.000621371
        break
      case 'workouts_completed':
        current = filtered.length
        break
      case 'active_calories':
        current = filtered.reduce((s, w) => s + (w.active_calories ?? 0), 0)
        break
      case 'active_minutes':
        current = filtered.reduce((s, w) => s + (w.duration_seconds ?? 0), 0) / 60
        break
    }

    const dayOfYear = Math.max(1, Math.floor((Date.now() - new Date(`${year}-01-01`).getTime()) / 86400000) + 1)
    const projectedYearEnd = (current / dayOfYear) * 365
    const onPace = projectedYearEnd >= goal.target_value

    return { ...goal, current, projected: projectedYearEnd, onPace }
  })

  return NextResponse.json({ goals: goalsWithProgress })
}

export async function POST(req: NextRequest) {
  let body: unknown
  try { body = await req.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const supabase = getSupabaseServerClient()
  const { data, error } = await supabase.from('goals').insert(body as object).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ goal: data })
}

export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
  const supabase = getSupabaseServerClient()
  const { error } = await supabase.from('goals').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
