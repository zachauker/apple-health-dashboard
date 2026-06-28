create table workouts (
  id uuid primary key default gen_random_uuid(),
  workout_type text not null,
  source_name text not null,
  start_date timestamptz not null,
  end_date timestamptz not null,
  duration_seconds numeric,
  indoor boolean,
  distance_meters numeric,
  active_calories numeric,
  basal_calories numeric,
  step_count integer,
  avg_heart_rate numeric,
  min_heart_rate numeric,
  max_heart_rate numeric,
  avg_speed_mps numeric,
  avg_power_watts numeric,
  avg_stride_length_m numeric,
  elevation_gain_m numeric,
  swim_stroke_count integer,
  swim_pool_length_m numeric,
  created_at timestamptz default now(),
  constraint workouts_dedup unique (start_date, workout_type, source_name)
);

create index workouts_start_date_idx on workouts (start_date desc);
create index workouts_type_idx on workouts (workout_type);

create index workouts_type_date_idx on workouts (workout_type, start_date desc);
