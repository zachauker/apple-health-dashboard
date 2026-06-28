export interface Workout {
  id: string
  workout_type: string
  source_name: string
  start_date: string
  end_date: string
  duration_seconds: number | null
  indoor: boolean | null
  distance_meters: number | null
  active_calories: number | null
  basal_calories: number | null
  step_count: number | null
  avg_heart_rate: number | null
  min_heart_rate: number | null
  max_heart_rate: number | null
  avg_speed_mps: number | null
  avg_power_watts: number | null
  avg_stride_length_m: number | null
  elevation_gain_m: number | null
  swim_stroke_count: number | null
  swim_pool_length_m: number | null
  created_at: string
}

export interface HeartRateSample {
  id: string
  workout_id: string
  sampled_at: string
  bpm: number
}

export interface SwimLap {
  id: string
  workout_id: string
  lap_number: number
  duration_seconds: number | null
  swolf_score: number | null
  stroke_style: number | null
}

export interface WorkoutRoute {
  id: string
  workout_id: string
  latitude: number
  longitude: number
  altitude_m: number | null
  recorded_at: string
}

export interface Goal {
  id: string
  year: number
  metric: 'miles_run' | 'workouts_completed' | 'active_calories' | 'active_minutes'
  target_value: number
  workout_type_filter: string | null
  created_at: string
}

export type WorkoutInsert = Omit<Workout, 'id' | 'created_at'>
export type GoalInsert = Omit<Goal, 'id' | 'created_at'>
