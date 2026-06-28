create table heart_rate_samples (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references workouts(id) on delete cascade,
  sampled_at timestamptz not null,
  bpm integer not null
);

create index hr_samples_workout_idx on heart_rate_samples (workout_id);
create index hr_samples_time_idx on heart_rate_samples (sampled_at);
