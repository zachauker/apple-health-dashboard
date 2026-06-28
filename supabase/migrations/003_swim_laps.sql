create table swim_laps (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references workouts(id) on delete cascade,
  lap_number integer not null,
  duration_seconds numeric,
  swolf_score numeric,
  stroke_style integer
);

create index swim_laps_workout_idx on swim_laps (workout_id, lap_number);
