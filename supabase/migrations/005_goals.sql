create table goals (
  id uuid primary key default gen_random_uuid(),
  year integer not null,
  metric text not null check (metric in ('miles_run','workouts_completed','active_calories','active_minutes')),
  target_value numeric not null,
  workout_type_filter text,
  created_at timestamptz default now()
);

create index goals_year_idx on goals (year);
