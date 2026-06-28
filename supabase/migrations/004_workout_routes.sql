create table workout_routes (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references workouts(id) on delete cascade,
  latitude numeric not null,
  longitude numeric not null,
  altitude_m numeric,
  recorded_at timestamptz not null
);

create index workout_routes_workout_idx on workout_routes (workout_id, recorded_at);
