# Apple Health Dashboard — Design Spec

**Date:** 2026-06-27  
**Status:** Approved

---

## Overview

A personal web dashboard for analyzing and visualizing Apple Watch workout data. Ingests Apple Health export ZIP files, stores parsed workouts in a database, and presents trend charts, per-workout detail, yearly goal tracking, and a global time period filter. Running is the primary focus, but all workout types are stored and accessible.

---

## Architecture

**Stack:**
- **Next.js 14 (App Router)** — frontend and API routes, deployed on Vercel
- **Supabase Postgres** — persistent workout storage with live goal progress queries
- **Tailwind CSS + shadcn/ui** — component library and styling
- **Recharts** — time-series and trend charts
- **Mapbox GL JS** — outdoor route maps (free tier)

**Data flow:**
1. User uploads Apple Health ZIP via the Import page (or posts it via API key for Shortcuts automation)
2. Next.js API route unzips the file in memory, streams `export.xml` through an XML parser, and parses each `<Workout>` element along with its `WorkoutStatistics`, `WorkoutEvent` (laps), and `WorkoutRoute` (GPX path) children
3. Parsed workouts are upserted into Supabase using the composite dedup key `(start_date, workout_type, source_name)`
4. GPX route files referenced via `FileReference` are parsed and upserted into `workout_routes`
5. Heart rate samples from `<Record type="HKQuantityTypeIdentifierHeartRate">` elements are matched to workouts by timestamp overlap and stored in `heart_rate_samples`
6. Dashboard pages query Supabase directly via the Supabase JS client, filtered by the active global period

**Automation hook:**  
`POST /api/import` accepts a multipart ZIP upload. A static API key (stored in Vercel environment variables) must be provided in the `Authorization` header. This is the endpoint an Apple Shortcut will POST to for automated sync.

---

## Database Schema

### `workouts`
One row per workout. All types stored; running fields nullable for non-running workouts.

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | generated |
| `workout_type` | text | e.g. `HKWorkoutActivityTypeRunning` |
| `source_name` | text | e.g. `Zachary's Apple Watch` |
| `start_date` | timestamptz | |
| `end_date` | timestamptz | |
| `duration_seconds` | numeric | |
| `indoor` | boolean | from `HKIndoorWorkout` metadata |
| `distance_meters` | numeric | from `DistanceWalkingRunning` or `DistanceSwimming` |
| `active_calories` | numeric | from `ActiveEnergyBurned` |
| `basal_calories` | numeric | from `BasalEnergyBurned` |
| `step_count` | int | from `StepCount` |
| `avg_heart_rate` | numeric | from `HeartRate` WorkoutStatistics |
| `min_heart_rate` | numeric | |
| `max_heart_rate` | numeric | |
| `avg_speed_mps` | numeric | from `RunningSpeed` average |
| `avg_power_watts` | numeric | from `RunningPower` average |
| `avg_stride_length_m` | numeric | from `RunningStrideLength` average |
| `elevation_gain_m` | numeric | from `HKElevationAscended` metadata (cm → m) |
| `swim_stroke_count` | int | from `SwimmingStrokeCount` |
| `swim_pool_length_m` | numeric | from `HKLapLength` metadata |

**Unique constraint:** `(start_date, workout_type, source_name)` — prevents duplicate imports.

---

### `heart_rate_samples`
Per-workout heart rate time series, for drawing the HR graph on the detail page.

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `workout_id` | uuid FK → workouts | |
| `sampled_at` | timestamptz | |
| `bpm` | int | |

---

### `swim_laps`
One row per lap event from a swimming workout.

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `workout_id` | uuid FK → workouts | |
| `lap_number` | int | |
| `duration_seconds` | numeric | |
| `swolf_score` | numeric | |
| `stroke_style` | int | 1=mixed, 2=freestyle, 3=backstroke, 4=breaststroke |

---

### `workout_routes`
GPS points for outdoor runs and walks.

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `workout_id` | uuid FK → workouts | |
| `latitude` | numeric | |
| `longitude` | numeric | |
| `altitude_m` | numeric | |
| `recorded_at` | timestamptz | |

---

### `goals`
User-defined yearly fitness targets.

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `year` | int | e.g. `2026` |
| `metric` | text | `miles_run` · `workouts_completed` · `active_calories` · `active_minutes` |
| `target_value` | numeric | |
| `workout_type_filter` | text | nullable; e.g. `HKWorkoutActivityTypeRunning` for running-only goals |

Progress is computed live against the `workouts` table — no cached totals.

---

## Pages

### Global Period Selector
Lives in the app header. Pills for: **This Week · This Month · [current year] · [prior years…] · Custom**. Defaults to the current year on first load. Changing the period updates all pages simultaneously. Prior years are auto-populated from the earliest workout date in the database.

---

### Overview (default landing page)
- **Summary cards** (scoped to selected period): total runs, total distance (mi), total active calories, avg pace, current streak
- **Recent workouts** list (last 10, all types), with type icon, date, distance, duration
- **30-day pace sparkline** (running only) — always shows last 30 days regardless of period, for at-a-glance momentum
- **Goal progress mini-bars** for the selected year's goals (links to Goals page)

---

### Trends
- Time-series charts for: **pace** (runs), **avg heart rate**, **weekly distance**, **weekly active calories**
- Workout type filter (defaults to Running); each chart independently togglable
- Date range respects the global period selector
- Charts use Recharts `LineChart` / `BarChart` with tooltips

---

### Workouts
- Filterable, sortable table of all workouts (type, date, distance, duration, avg HR, calories)
- Type filter, date sort, search by date
- Clicking a row opens **Workout Detail**:
  - Key stats grid (distance, pace, duration, HR, elevation, calories)
  - Route map (Mapbox, outdoor workouts only)
  - Heart rate graph over workout duration
  - Swim lap table (swimming workouts only)
  - Running mechanics section (power, stride length — newer Apple Watch data only)

---

### Goals
- Displays goals for the selected year
- Each goal shows: metric name, workout type scope, progress bar, current value / target, pace projection ("on pace for X by Dec 31" or "Y behind pace")
- **Add Goal** button: year (pre-filled from period), metric dropdown, target value, optional workout type filter
- Switching the period to a prior year shows that year's goals and final completion status

---

### Import
- Drag-and-drop ZIP upload (or file picker)
- Import progress indicator (streaming parse status)
- Import history: timestamp, workouts added, workouts skipped (duplicates)
- API key display (for Shortcuts automation) with copy button and regenerate option

---

## Import & Parsing Logic

The XML parser streams `export.xml` to avoid loading the full ~1.4 GB file into memory (confirmed size from the user's export). Uses a SAX-style streaming parser (`node-expat` or `sax`).

For each `<Workout>` element:
1. Extract attributes: `workoutActivityType`, `duration`, `startDate`, `endDate`, `sourceName`
2. Collect child `<WorkoutStatistics>` for typed metrics
3. Collect child `<MetadataEntry>` for `HKIndoorWorkout`, `HKElevationAscended`, `HKLapLength`, etc.
4. Collect child `<WorkoutEvent type="HKWorkoutEventTypeLap">` for swim laps
5. Collect child `<WorkoutRoute>` → `<FileReference path>` for GPX linking
6. Upsert into `workouts` via `ON CONFLICT (start_date, workout_type, source_name) DO UPDATE`

After all workouts are parsed:
- For each GPX `FileReference`, locate the matching file in the ZIP and parse lat/lng/altitude/time points → upsert into `workout_routes`
- Match `<Record type="HKQuantityTypeIdentifierHeartRate">` elements by timestamp overlap to workouts → upsert into `heart_rate_samples`

---

## Automation (Apple Shortcuts)

An iOS Shortcut can automate the export and upload:
1. Shortcut triggers Apple Health export (manual step — Health app doesn't expose a programmatic export API)
2. Shortcut retrieves the ZIP from Files/iCloud Drive
3. Shortcut POSTs the ZIP to `POST /api/import` with `Authorization: Bearer <api_key>` header

The API key is a static secret stored in a Vercel environment variable (`IMPORT_API_KEY`). It is displayed (once) in the Import page UI with a regenerate option.

---

## Error Handling

- **Oversized uploads**: Vercel's default 4.5 MB body limit must be bypassed using `export const config = { api: { bodyParser: false } }` and streaming. The ZIP itself is streamed; individual files within it are extracted on demand.
- **Duplicate imports**: handled by the unique constraint — duplicates are silently skipped and counted in the import summary.
- **Missing GPS files**: if a `FileReference` path isn't found in the ZIP, skip route import for that workout; log a warning in the import summary.
- **Partial imports**: if parsing fails mid-file, already-upserted workouts remain; the error is surfaced in the import UI with the last successfully processed workout date.

---

## Out of Scope

- Multi-user support / authentication (personal use only — no login required)
- Non-workout health data (sleep, nutrition, steps outside of workouts, HRV)
- Real-time sync (no HealthKit API access from a web app)
- Native iOS/macOS app
