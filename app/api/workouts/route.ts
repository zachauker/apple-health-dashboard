import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const start = searchParams.get('start')
  const end = searchParams.get('end')
  const type = searchParams.get('type')
  const limit = parseInt(searchParams.get('limit') ?? '50')
  const offset = parseInt(searchParams.get('offset') ?? '0')

  const supabase = getSupabaseServerClient()
  let query = supabase
    .from('workouts')
    .select('*', { count: 'exact' })
    .order('start_date', { ascending: false })
    .range(offset, offset + limit - 1)

  if (start) query = query.gte('start_date', start)
  if (end) query = query.lte('start_date', end)
  if (type) query = query.eq('workout_type', type)

  const { data, error, count } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data, count })
}
