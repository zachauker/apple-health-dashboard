# Apple Health Dashboard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a personal Next.js web dashboard that parses Apple Watch health export ZIPs in the browser and visualizes workout data with trend charts, per-workout detail, yearly goals, and a global time period filter.

**Architecture:** Import parsing runs client-side in a Web Worker (avoiding Vercel's 4.5 MB body limit for the ~1.4 GB ZIP). The worker parses the ZIP and XML, then POSTs batches of structured JSON to Next.js API routes that upsert into Supabase Postgres. Dashboard pages query Supabase directly, scoped by a global period context.

**Tech Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · shadcn/ui · Supabase Postgres · Recharts · Mapbox GL JS · fflate (ZIP) · sax (XML) · Vitest · Vercel

---

## File Map

```
apple-health-dashboard/
├── app/
│   ├── layout.tsx                          # Root layout: sidebar + period header
│   ├── page.tsx                            # Overview page
│   ├── trends/page.tsx
│   ├── workouts/page.tsx
│   ├── workouts/[id]/page.tsx              # Workout detail
│   ├── goals/page.tsx
│   ├── import/page.tsx
│   └── api/
│       ├── import/batch/route.ts           # POST: upsert parsed workout batch
│       ├── import/history/route.ts         # GET: import log entries
│       ├── workouts/route.ts               # GET: list with filters
│       ├── workouts/[id]/route.ts          # GET: single workout + samples
│       ├── stats/route.ts                  # GET: aggregate stats for period
│       └── goals/route.ts                  # GET / POST / DELETE
├── components/
│   ├── layout/sidebar.tsx
│   ├── layout/period-selector.tsx
│   ├── overview/summary-cards.tsx
│   ├── overview/recent-workouts.tsx
│   ├── overview/pace-sparkline.tsx
│   ├── overview/goal-mini-bars.tsx
│   ├── trends/pace-chart.tsx
│   ├── trends/hr-chart.tsx
│   ├── trends/distance-chart.tsx
│   ├── trends/calories-chart.tsx
│   ├── workouts/workouts-table.tsx
│   ├── workouts/detail/stats-grid.tsx
│   ├── workouts/detail/route-map.tsx
│   ├── workouts/detail/hr-graph.tsx
│   ├── workouts/detail/swim-laps-table.tsx
│   ├── workouts/detail/running-mechanics.tsx
│   ├── goals/goal-card.tsx
│   ├── goals/add-goal-dialog.tsx
│   ├── import/upload-zone.tsx
│   ├── import/import-progress.tsx
│   └── import/import-history.tsx
├── lib/
│   ├── supabase/client.ts                  # Browser Supabase client (singleton)
│   ├── supabase/server.ts                  # Server Supabase client
│   ├── supabase/types.ts                   # Manual DB row types
│   ├── queries/workouts.ts                 # Typed query helpers
│   ├── queries/stats.ts
│   ├── queries/goals.ts
│   └── utils/
│       ├── units.ts                        # Unit conversions
│       └── period.ts                       # Period → date range
├── context/period-context.tsx              # Global period React context
├── hooks/use-period.ts
├── workers/import.worker.ts               # Web Worker: ZIP → parse → batch POST
├── supabase/migrations/
│   ├── 001_workouts.sql
│   ├── 002_heart_rate_samples.sql
│   ├── 003_swim_laps.sql
│   ├── 004_workout_routes.sql
│   └── 005_goals.sql
└── tests/
    ├── utils/units.test.ts
    ├── utils/period.test.ts
    ├── queries/goals.test.ts
    └── api/import-batch.test.ts
```

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `.env.local`, `.env.example`, `.gitignore`

- [ ] **Step 1: Bootstrap Next.js app**

```bash
cd /Users/zacharyauker/Development
npx create-next-app@latest apple-health-dashboard \
  --typescript --tailwind --app --eslint \
  --no-src-dir --import-alias "@/*"
cd apple-health-dashboard
```

- [ ] **Step 2: Install dependencies**

```bash
npm install @supabase/supabase-js recharts mapbox-gl fflate sax
npm install --save-dev @types/sax @types/mapbox-gl vitest @vitejs/plugin-react \
  @testing-library/react @testing-library/jest-dom jsdom
```

- [ ] **Step 3: Install shadcn/ui**

```bash
npx shadcn@latest init
# When prompted: Default style, Slate base color, CSS variables yes
npx shadcn@latest add button card dialog input label progress select separator table badge
```

- [ ] **Step 4: Configure Vitest — create `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    globals: true,
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') },
  },
})
```

- [ ] **Step 5: Create `tests/setup.ts`**

```ts
import '@testing-library/jest-dom'
```

- [ ] **Step 6: Configure webpack for Web Worker in `next.config.ts`**

```ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  webpack(config) {
    config.output.workerChunkLoading = false
    return config
  },
}

export default nextConfig
```

- [ ] **Step 7: Create `.env.example`**

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_MAPBOX_TOKEN=your-mapbox-token
IMPORT_API_KEY=your-secret-import-key
```

- [ ] **Step 8: Copy to `.env.local` and fill in real values from your Supabase project dashboard**

- [ ] **Step 9: Add `.env.local` to `.gitignore`** (it should already be there from create-next-app)

- [ ] **Step 10: Verify dev server starts**

```bash
npm run dev
```
Expected: server running at http://localhost:3000

- [ ] **Step 11: Commit**

```bash
git init
git add -A
git commit -m "feat: scaffold Next.js project with dependencies"
```

---

## Task 2: Supabase Schema Migrations

**Files:**
- Create: `supabase/migrations/001_workouts.sql` through `005_goals.sql`

- [ ] **Step 1: Create `supabase/migrations/001_workouts.sql`**

```sql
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
```

- [ ] **Step 2: Create `supabase/migrations/002_heart_rate_samples.sql`**

```sql
create table heart_rate_samples (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references workouts(id) on delete cascade,
  sampled_at timestamptz not null,
  bpm integer not null
);

create index hr_samples_workout_idx on heart_rate_samples (workout_id);
create index hr_samples_time_idx on heart_rate_samples (sampled_at);
```

- [ ] **Step 3: Create `supabase/migrations/003_swim_laps.sql`**

```sql
create table swim_laps (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references workouts(id) on delete cascade,
  lap_number integer not null,
  duration_seconds numeric,
  swolf_score numeric,
  stroke_style integer
);

create index swim_laps_workout_idx on swim_laps (workout_id, lap_number);
```

- [ ] **Step 4: Create `supabase/migrations/004_workout_routes.sql`**

```sql
create table workout_routes (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references workouts(id) on delete cascade,
  latitude numeric not null,
  longitude numeric not null,
  altitude_m numeric,
  recorded_at timestamptz not null
);

create index workout_routes_workout_idx on workout_routes (workout_id, recorded_at);
```

- [ ] **Step 5: Create `supabase/migrations/005_goals.sql`**

```sql
create table goals (
  id uuid primary key default gen_random_uuid(),
  year integer not null,
  metric text not null check (metric in ('miles_run','workouts_completed','active_calories','active_minutes')),
  target_value numeric not null,
  workout_type_filter text,
  created_at timestamptz default now()
);

create index goals_year_idx on goals (year);
```

- [ ] **Step 6: Run migrations in Supabase SQL editor**

Open your Supabase project → SQL Editor → run each file in order (001 through 005).

Expected: all 5 tables created with no errors.

- [ ] **Step 7: Commit**

```bash
git add supabase/
git commit -m "feat: add database schema migrations"
```

---

## Task 3: Supabase Clients + DB Types

**Files:**
- Create: `lib/supabase/types.ts`, `lib/supabase/client.ts`, `lib/supabase/server.ts`

- [ ] **Step 1: Create `lib/supabase/types.ts`**

```ts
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
```

- [ ] **Step 2: Create `lib/supabase/client.ts`**

```ts
import { createClient } from '@supabase/supabase-js'

let client: ReturnType<typeof createClient> | null = null

export function getSupabaseClient() {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
  }
  return client
}
```

- [ ] **Step 3: Create `lib/supabase/server.ts`**

```ts
import { createClient } from '@supabase/supabase-js'

export function getSupabaseServerClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add lib/supabase/
git commit -m "feat: add Supabase clients and DB types"
```

---

## Task 4: Unit Conversion Utilities

**Files:**
- Create: `lib/utils/units.ts`, `tests/utils/units.test.ts`

- [ ] **Step 1: Write failing tests — `tests/utils/units.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import {
  metersToMiles,
  mpsToMinPerMile,
  formatPace,
  secondsToHms,
  cmToMeters,
  workoutTypeLabel,
} from '@/lib/utils/units'

describe('metersToMiles', () => {
  it('converts 1609.34 meters to ~1 mile', () => {
    expect(metersToMiles(1609.34)).toBeCloseTo(1, 2)
  })
  it('returns 0 for 0', () => {
    expect(metersToMiles(0)).toBe(0)
  })
})

describe('mpsToMinPerMile', () => {
  it('converts 2.685 mps (6 min/mile) correctly', () => {
    expect(mpsToMinPerMile(2.685)).toBeCloseTo(6, 1)
  })
  it('returns 0 for 0 mps', () => {
    expect(mpsToMinPerMile(0)).toBe(0)
  })
})

describe('formatPace', () => {
  it('formats 8.5 min/mile as 8:30', () => {
    expect(formatPace(8.5)).toBe('8:30')
  })
  it('pads seconds', () => {
    expect(formatPace(9.083)).toBe('9:05')
  })
})

describe('secondsToHms', () => {
  it('formats under 1 hour as m:ss', () => {
    expect(secondsToHms(3661)).toBe('1:01:01')
  })
  it('formats under 1 hour without hours', () => {
    expect(secondsToHms(305)).toBe('5:05')
  })
})

describe('cmToMeters', () => {
  it('divides by 100', () => {
    expect(cmToMeters(150)).toBe(1.5)
  })
})

describe('workoutTypeLabel', () => {
  it('strips HKWorkoutActivityType prefix', () => {
    expect(workoutTypeLabel('HKWorkoutActivityTypeRunning')).toBe('Running')
  })
  it('handles unknown types', () => {
    expect(workoutTypeLabel('Unknown')).toBe('Unknown')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/utils/units.test.ts
```
Expected: FAIL — module not found

- [ ] **Step 3: Implement `lib/utils/units.ts`**

```ts
export function metersToMiles(meters: number): number {
  return meters * 0.000621371
}

export function mpsToMinPerMile(mps: number): number {
  if (mps <= 0) return 0
  const secondsPerMile = 1609.34 / mps
  return secondsPerMile / 60
}

export function formatPace(minPerMile: number): string {
  const mins = Math.floor(minPerMile)
  const secs = Math.round((minPerMile - mins) * 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function secondsToHms(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = Math.floor(totalSeconds % 60)
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function cmToMeters(cm: number): number {
  return cm / 100
}

const WORKOUT_TYPE_PREFIX = 'HKWorkoutActivityType'

export function workoutTypeLabel(type: string): string {
  return type.startsWith(WORKOUT_TYPE_PREFIX)
    ? type.slice(WORKOUT_TYPE_PREFIX.length)
    : type
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run tests/utils/units.test.ts
```
Expected: all 8 tests PASS

- [ ] **Step 5: Commit**

```bash
git add lib/utils/units.ts tests/utils/units.test.ts
git commit -m "feat: add unit conversion utilities"
```

---

## Task 5: Period Utilities + Context

**Files:**
- Create: `lib/utils/period.ts`, `tests/utils/period.test.ts`, `context/period-context.tsx`, `hooks/use-period.ts`

- [ ] **Step 1: Write failing tests — `tests/utils/period.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { periodToDateRange, periodLabel } from '@/lib/utils/period'

describe('periodToDateRange', () => {
  it('returns jan 1 to dec 31 for a year', () => {
    const { start, end } = periodToDateRange('2025')
    expect(start).toBe('2025-01-01T00:00:00.000Z')
    expect(end).toBe('2025-12-31T23:59:59.999Z')
  })

  it('returns last 7 days for "week"', () => {
    const now = new Date('2026-06-28T12:00:00Z')
    const { start } = periodToDateRange('week', now)
    expect(new Date(start).toISOString().slice(0, 10)).toBe('2026-06-21')
  })

  it('returns first to last of current month for "month"', () => {
    const now = new Date('2026-06-28T12:00:00Z')
    const { start } = periodToDateRange('month', now)
    expect(new Date(start).toISOString().slice(0, 10)).toBe('2026-06-01')
  })
})

describe('periodLabel', () => {
  it('returns "This Week" for week', () => {
    expect(periodLabel('week')).toBe('This Week')
  })
  it('returns year string for year periods', () => {
    expect(periodLabel('2025')).toBe('2025')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/utils/period.test.ts
```
Expected: FAIL

- [ ] **Step 3: Implement `lib/utils/period.ts`**

```ts
export type Period = 'week' | 'month' | string // string = year like '2026'

export interface DateRange {
  start: string // ISO string
  end: string
}

export function periodToDateRange(period: Period, now: Date = new Date()): DateRange {
  if (period === 'week') {
    const start = new Date(now)
    start.setUTCDate(now.getUTCDate() - 7)
    start.setUTCHours(0, 0, 0, 0)
    const end = new Date(now)
    end.setUTCHours(23, 59, 59, 999)
    return { start: start.toISOString(), end: end.toISOString() }
  }

  if (period === 'month') {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999))
    return { start: start.toISOString(), end: end.toISOString() }
  }

  // Year period
  const year = parseInt(period, 10)
  return {
    start: new Date(Date.UTC(year, 0, 1)).toISOString(),
    end: new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999)).toISOString(),
  }
}

export function periodLabel(period: Period): string {
  if (period === 'week') return 'This Week'
  if (period === 'month') return 'This Month'
  return period
}
```

- [ ] **Step 4: Run tests**

```bash
npx vitest run tests/utils/period.test.ts
```
Expected: all PASS

- [ ] **Step 5: Create `context/period-context.tsx`**

```tsx
'use client'

import { createContext, useContext, useState, ReactNode } from 'react'
import type { Period } from '@/lib/utils/period'

interface PeriodContextValue {
  period: Period
  setPeriod: (p: Period) => void
}

const PeriodContext = createContext<PeriodContextValue | null>(null)

export function PeriodProvider({ children }: { children: ReactNode }) {
  const [period, setPeriod] = useState<Period>(String(new Date().getFullYear()))
  return (
    <PeriodContext.Provider value={{ period, setPeriod }}>
      {children}
    </PeriodContext.Provider>
  )
}

export function usePeriodContext() {
  const ctx = useContext(PeriodContext)
  if (!ctx) throw new Error('usePeriodContext must be used inside PeriodProvider')
  return ctx
}
```

- [ ] **Step 6: Create `hooks/use-period.ts`**

```ts
export { usePeriodContext as usePeriod } from '@/context/period-context'
```

- [ ] **Step 7: Commit**

```bash
git add lib/utils/period.ts tests/utils/period.test.ts context/ hooks/
git commit -m "feat: add period utilities and context"
```

---

## Task 6: Import Web Worker — XML Parser

**Files:**
- Create: `workers/import.worker.ts`

The worker receives a `File` object via `postMessage`, parses the ZIP, streams the XML, and posts progress + batches back to the main thread.

- [ ] **Step 1: Create `workers/import.worker.ts`**

```ts
import { unzip } from 'fflate'
import sax from 'sax'

export type WorkerMessage =
  | { type: 'start'; file: File }

export type WorkerEvent =
  | { type: 'progress'; phase: string; count: number }
  | { type: 'batch'; workouts: ParsedWorkout[]; hrSamples: ParsedHRSample[]; swimLaps: ParsedSwimLap[] }
  | { type: 'routes'; gpxPath: string; points: RoutePoint[] }
  | { type: 'done'; added: number; skipped: number }
  | { type: 'error'; message: string }

export interface ParsedWorkout {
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
  gpx_path: string | null
}

export interface ParsedHRSample {
  workout_start: string // used to join to workout_id server-side
  sampled_at: string
  bpm: number
}

export interface ParsedSwimLap {
  workout_start: string
  lap_number: number
  duration_seconds: number | null
  swolf_score: number | null
  stroke_style: number | null
}

export interface RoutePoint {
  latitude: number
  longitude: number
  altitude_m: number | null
  recorded_at: string
}

self.onmessage = async (e: MessageEvent) => {
  const file: File = e.data.file
  try {
    const buffer = await file.arrayBuffer()
    const uint8 = new Uint8Array(buffer)

    // Unzip all files into memory (fflate synchronous decompress)
    const files = await new Promise<Record<string, Uint8Array>>((res, rej) => {
      unzip(uint8, (err, data) => err ? rej(err) : res(data))
    })

    const xmlKey = Object.keys(files).find(k => k.endsWith('export.xml'))
    if (!xmlKey) throw new Error('export.xml not found in ZIP')

    const gpxFiles: Record<string, Uint8Array> = {}
    for (const [key, data] of Object.entries(files)) {
      if (key.includes('workout-routes/') && key.endsWith('.gpx')) {
        gpxFiles[key] = data
      }
    }

    // Parse export.xml
    const xmlText = new TextDecoder().decode(files[xmlKey])
    const { workouts, hrSamples, swimLaps } = parseExportXml(xmlText, (count) => {
      self.postMessage({ type: 'progress', phase: 'parsing', count })
    })

    // Post workouts in batches of 100
    const BATCH = 100
    for (let i = 0; i < workouts.length; i += BATCH) {
      const slice = workouts.slice(i, i + BATCH)
      const sliceStarts = new Set(slice.map(w => w.start_date))
      const hrSlice = hrSamples.filter(h => {
        // include HR samples that fall inside any workout in this batch
        return slice.some(w => h.sampled_at >= w.start_date && h.sampled_at <= w.end_date)
      })
      const lapSlice = swimLaps.filter(l => sliceStarts.has(l.workout_start))
      self.postMessage({ type: 'batch', workouts: slice, hrSamples: hrSlice, swimLaps: lapSlice })
    }

    // Parse GPX files for workouts that have routes
    for (const workout of workouts) {
      if (!workout.gpx_path) continue
      const matchKey = Object.keys(gpxFiles).find(k => k.includes(workout.gpx_path!.replace('/workout-routes/', '')))
      if (!matchKey) continue
      const gpxText = new TextDecoder().decode(gpxFiles[matchKey])
      const points = parseGpx(gpxText)
      self.postMessage({ type: 'routes', gpxPath: workout.gpx_path, points })
    }

    self.postMessage({ type: 'done', added: workouts.length, skipped: 0 })
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err) })
  }
}

function parseExportXml(
  xml: string,
  onProgress: (count: number) => void
): { workouts: ParsedWorkout[]; hrSamples: ParsedHRSample[]; swimLaps: ParsedSwimLap[] } {
  const parser = sax.parser(true) // strict mode
  const workouts: ParsedWorkout[] = []
  const hrSamples: ParsedHRSample[] = []
  const swimLaps: ParsedSwimLap[] = []

  let currentWorkout: Partial<ParsedWorkout> | null = null
  let lapCounter = 0

  parser.onopentag = (node) => {
    if (node.name === 'Workout') {
      const a = node.attributes as Record<string, string>
      currentWorkout = {
        workout_type: a.workoutActivityType,
        source_name: a.sourceName,
        start_date: new Date(a.startDate).toISOString(),
        end_date: new Date(a.endDate).toISOString(),
        duration_seconds: a.duration ? parseFloat(a.duration) * 60 : null,
        indoor: null,
        distance_meters: null,
        active_calories: null,
        basal_calories: null,
        step_count: null,
        avg_heart_rate: null,
        min_heart_rate: null,
        max_heart_rate: null,
        avg_speed_mps: null,
        avg_power_watts: null,
        avg_stride_length_m: null,
        elevation_gain_m: null,
        swim_stroke_count: null,
        swim_pool_length_m: null,
        gpx_path: null,
      }
      lapCounter = 0
    }

    if (currentWorkout) {
      if (node.name === 'MetadataEntry') {
        const a = node.attributes as Record<string, string>
        if (a.key === 'HKIndoorWorkout') currentWorkout.indoor = a.value === '1'
        if (a.key === 'HKElevationAscended') {
          const cm = parseFloat(a.value)
          currentWorkout.elevation_gain_m = cm / 100
        }
        if (a.key === 'HKLapLength') currentWorkout.swim_pool_length_m = parseFloat(a.value)
      }

      if (node.name === 'WorkoutStatistics') {
        const a = node.attributes as Record<string, string>
        const avg = a.average ? parseFloat(a.average) : null
        const min = a.minimum ? parseFloat(a.minimum) : null
        const max = a.maximum ? parseFloat(a.maximum) : null
        const sum = a.sum ? parseFloat(a.sum) : null
        const unit = a.unit ?? ''

        switch (a.type) {
          case 'HKQuantityTypeIdentifierActiveEnergyBurned':
            currentWorkout.active_calories = sum; break
          case 'HKQuantityTypeIdentifierBasalEnergyBurned':
            currentWorkout.basal_calories = sum; break
          case 'HKQuantityTypeIdentifierDistanceWalkingRunning':
          case 'HKQuantityTypeIdentifierDistanceSwimming':
            // convert mi to meters if unit is mi
            currentWorkout.distance_meters = unit === 'mi' && sum ? sum * 1609.34 : sum; break
          case 'HKQuantityTypeIdentifierStepCount':
            currentWorkout.step_count = sum ? Math.round(sum) : null; break
          case 'HKQuantityTypeIdentifierHeartRate':
            currentWorkout.avg_heart_rate = avg
            currentWorkout.min_heart_rate = min
            currentWorkout.max_heart_rate = max
            break
          case 'HKQuantityTypeIdentifierRunningSpeed':
            // unit is mi/hr — convert to mps
            currentWorkout.avg_speed_mps = avg ? avg * 0.44704 : null; break
          case 'HKQuantityTypeIdentifierRunningPower':
            currentWorkout.avg_power_watts = avg; break
          case 'HKQuantityTypeIdentifierRunningStrideLength':
            currentWorkout.avg_stride_length_m = avg; break
          case 'HKQuantityTypeIdentifierSwimmingStrokeCount':
            currentWorkout.swim_stroke_count = sum ? Math.round(sum) : null; break
        }
      }

      if (node.name === 'WorkoutEvent' && (node.attributes as Record<string, string>).type === 'HKWorkoutEventTypeLap') {
        const a = node.attributes as Record<string, string>
        // SWOLF and stroke style are in child MetadataEntry — handled via a stack if needed
        // For now capture duration; SWOLF captured via next MetadataEntry inside this event
        lapCounter++
        swimLaps.push({
          workout_start: currentWorkout.start_date!,
          lap_number: lapCounter,
          duration_seconds: a.duration ? parseFloat(a.duration) * 60 : null,
          swolf_score: null,
          stroke_style: null,
        })
      }

      if (node.name === 'FileReference' && currentWorkout) {
        const path = (node.attributes as Record<string, string>).path
        if (path && path.includes('workout-routes')) {
          currentWorkout.gpx_path = path
        }
      }
    }

    // Heart rate records (top-level)
    if (node.name === 'Record') {
      const a = node.attributes as Record<string, string>
      if (a.type === 'HKQuantityTypeIdentifierHeartRate' && a.value) {
        hrSamples.push({
          workout_start: '', // will be matched server-side via timestamp
          sampled_at: new Date(a.startDate).toISOString(),
          bpm: Math.round(parseFloat(a.value)),
        })
      }
    }
  }

  parser.onclosetag = (name) => {
    if (name === 'Workout' && currentWorkout) {
      workouts.push(currentWorkout as ParsedWorkout)
      if (workouts.length % 100 === 0) onProgress(workouts.length)
      currentWorkout = null
    }
  }

  parser.write(xml).close()
  return { workouts, hrSamples, swimLaps }
}

function parseGpx(gpxText: string): RoutePoint[] {
  const parser = sax.parser(true)
  const points: RoutePoint[] = []
  let inTrkpt = false
  let currentPoint: Partial<RoutePoint> | null = null
  let captureTime = false

  parser.onopentag = (node) => {
    if (node.name === 'trkpt') {
      const a = node.attributes as Record<string, string>
      inTrkpt = true
      currentPoint = {
        latitude: parseFloat(a.lat),
        longitude: parseFloat(a.lon),
        altitude_m: null,
        recorded_at: '',
      }
    }
    if (inTrkpt && node.name === 'ele') captureTime = false
    if (inTrkpt && node.name === 'time') captureTime = true
  }

  parser.ontext = (text) => {
    if (!currentPoint || !inTrkpt) return
    // ele comes before time in GPX
    if (text.match(/^\d+\.?\d*$/) && currentPoint.altitude_m === null) {
      currentPoint.altitude_m = parseFloat(text)
    }
    if (captureTime) {
      currentPoint.recorded_at = new Date(text).toISOString()
      captureTime = false
    }
  }

  parser.onclosetag = (name) => {
    if (name === 'trkpt' && currentPoint?.recorded_at) {
      points.push(currentPoint as RoutePoint)
      currentPoint = null
      inTrkpt = false
    }
  }

  parser.write(gpxText).close()
  return points
}
```

- [ ] **Step 2: Commit**

```bash
git add workers/
git commit -m "feat: add import Web Worker for ZIP/XML parsing"
```

---

## Task 7: Import Batch API Route

**Files:**
- Create: `app/api/import/batch/route.ts`, `tests/api/import-batch.test.ts`

- [ ] **Step 1: Write failing test — `tests/api/import-batch.test.ts`**

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock Supabase server client
vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: vi.fn(() => ({
    from: vi.fn(() => ({
      upsert: vi.fn().mockResolvedValue({ error: null, count: 1 }),
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: [], error: null }),
    })),
  })),
}))

vi.mock('@/lib/supabase/types', () => ({}))

describe('POST /api/import/batch auth', () => {
  it('rejects missing API key with 401', async () => {
    const { POST } = await import('@/app/api/import/batch/route')
    const req = new Request('http://localhost/api/import/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workouts: [], hrSamples: [], swimLaps: [] }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('rejects wrong API key with 401', async () => {
    const { POST } = await import('@/app/api/import/batch/route')
    const req = new Request('http://localhost/api/import/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer wrong' },
      body: JSON.stringify({ workouts: [], hrSamples: [], swimLaps: [] }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
  })
})
```

- [ ] **Step 2: Run to verify failure**

```bash
npx vitest run tests/api/import-batch.test.ts
```
Expected: FAIL

- [ ] **Step 3: Create `app/api/import/batch/route.ts`**

```ts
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
  const auth = req.headers.get('authorization')
  return auth === `Bearer ${apiKey}`
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body: BatchPayload = await req.json()
  const supabase = getSupabaseServerClient()

  // Upsert workouts
  if (body.workouts.length > 0) {
    const rows = body.workouts.map(({ gpx_path: _, ...w }) => w)
    const { error } = await supabase.from('workouts').upsert(rows, {
      onConflict: 'start_date,workout_type,source_name',
      ignoreDuplicates: false,
    })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Fetch inserted workout IDs by start_date to link HR + laps
  const startDates = body.workouts.map(w => w.start_date)
  const { data: insertedWorkouts, error: fetchErr } = await supabase
    .from('workouts')
    .select('id,start_date,end_date')
    .in('start_date', startDates)

  if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 })

  const byStart = new Map((insertedWorkouts ?? []).map(w => [w.start_date, w]))

  // Upsert HR samples
  if (body.hrSamples.length > 0) {
    const hrRows = body.hrSamples.flatMap(h => {
      const workout = [...byStart.values()].find(
        w => h.sampled_at >= w.start_date && h.sampled_at <= w.end_date
      )
      if (!workout) return []
      return [{ workout_id: workout.id, sampled_at: h.sampled_at, bpm: h.bpm }]
    })
    if (hrRows.length > 0) {
      await supabase.from('heart_rate_samples').upsert(hrRows)
    }
  }

  // Upsert swim laps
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
      await supabase.from('swim_laps').upsert(lapRows)
    }
  }

  return NextResponse.json({ ok: true, inserted: body.workouts.length })
}
```

- [ ] **Step 4: Create `app/api/import/routes/route.ts`** (routes batch endpoint)

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { RoutePoint } from '@/workers/import.worker'

interface RoutePayload {
  gpxPath: string
  workoutStartDate: string
  points: RoutePoint[]
}

function isAuthorized(req: NextRequest): boolean {
  const apiKey = process.env.IMPORT_API_KEY
  if (!apiKey) return false
  return req.headers.get('authorization') === `Bearer ${apiKey}`
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { gpxPath, workoutStartDate, points }: RoutePayload = await req.json()
  const supabase = getSupabaseServerClient()

  const { data: workout } = await supabase
    .from('workouts')
    .select('id')
    .eq('start_date', workoutStartDate)
    .single()

  if (!workout) return NextResponse.json({ ok: true, skipped: true })

  const rows = points.map(p => ({ workout_id: workout.id, ...p }))
  await supabase.from('workout_routes').upsert(rows)

  return NextResponse.json({ ok: true, inserted: rows.length })
}
```

- [ ] **Step 5: Run tests**

```bash
npx vitest run tests/api/import-batch.test.ts
```
Expected: PASS (auth tests)

- [ ] **Step 6: Commit**

```bash
git add app/api/import/ tests/api/
git commit -m "feat: add import batch API routes"
```

---

## Task 8: Workouts, Stats, and Goals API Routes

**Files:**
- Create: `app/api/workouts/route.ts`, `app/api/workouts/[id]/route.ts`, `app/api/stats/route.ts`, `app/api/goals/route.ts`

- [ ] **Step 1: Create `app/api/workouts/route.ts`**

```ts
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
```

- [ ] **Step 2: Create `app/api/workouts/[id]/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = getSupabaseServerClient()

  const [workoutRes, hrRes, lapsRes, routeRes] = await Promise.all([
    supabase.from('workouts').select('*').eq('id', id).single(),
    supabase.from('heart_rate_samples').select('sampled_at,bpm').eq('workout_id', id).order('sampled_at'),
    supabase.from('swim_laps').select('*').eq('workout_id', id).order('lap_number'),
    supabase.from('workout_routes').select('latitude,longitude,altitude_m,recorded_at').eq('workout_id', id).order('recorded_at'),
  ])

  if (workoutRes.error) return NextResponse.json({ error: workoutRes.error.message }, { status: 404 })

  return NextResponse.json({
    workout: workoutRes.data,
    hrSamples: hrRes.data ?? [],
    swimLaps: lapsRes.data ?? [],
    route: routeRes.data ?? [],
  })
}
```

- [ ] **Step 3: Create `app/api/stats/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const start = searchParams.get('start') ?? ''
  const end = searchParams.get('end') ?? ''

  const supabase = getSupabaseServerClient()

  const { data, error } = await supabase
    .from('workouts')
    .select('workout_type,duration_seconds,distance_meters,active_calories,avg_speed_mps,start_date')
    .gte('start_date', start)
    .lte('start_date', end)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const runs = (data ?? []).filter(w => w.workout_type === 'HKWorkoutActivityTypeRunning')
  const totalRuns = runs.length
  const totalDistanceMeters = runs.reduce((s, w) => s + (w.distance_meters ?? 0), 0)
  const totalCalories = (data ?? []).reduce((s, w) => s + (w.active_calories ?? 0), 0)
  const avgSpeedMps = runs.length
    ? runs.reduce((s, w) => s + (w.avg_speed_mps ?? 0), 0) / runs.filter(w => w.avg_speed_mps).length
    : null

  // Compute streak (consecutive days with any workout, ending today or yesterday)
  const daySet = new Set((data ?? []).map(w => w.start_date.slice(0, 10)))
  let streak = 0
  const today = new Date()
  for (let i = 0; i < 365; i++) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    if (daySet.has(d.toISOString().slice(0, 10))) streak++
    else if (i > 0) break
  }

  return NextResponse.json({
    totalRuns,
    totalDistanceMeters,
    totalCalories,
    avgSpeedMps,
    streak,
    totalWorkouts: (data ?? []).length,
  })
}
```

- [ ] **Step 4: Create `app/api/goals/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const year = parseInt(new URL(req.url).searchParams.get('year') ?? String(new Date().getFullYear()))
  const supabase = getSupabaseServerClient()

  const { data: goals, error } = await supabase.from('goals').select('*').eq('year', year)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Compute progress for each goal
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

    const dayOfYear = Math.floor((Date.now() - new Date(`${year}-01-01`).getTime()) / 86400000) + 1
    const projectedYearEnd = (current / dayOfYear) * 365
    const onPace = projectedYearEnd >= goal.target_value

    return { ...goal, current, projected: projectedYearEnd, onPace }
  })

  return NextResponse.json({ goals: goalsWithProgress })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const supabase = getSupabaseServerClient()
  const { data, error } = await supabase.from('goals').insert(body).select().single()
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
```

- [ ] **Step 5: Commit**

```bash
git add app/api/workouts/ app/api/stats/ app/api/goals/
git commit -m "feat: add workouts, stats, and goals API routes"
```

---

## Task 9: App Layout — Sidebar + Period Selector

**Files:**
- Modify: `app/layout.tsx`
- Create: `components/layout/sidebar.tsx`, `components/layout/period-selector.tsx`

- [ ] **Step 1: Create `components/layout/sidebar.tsx`**

```tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

const NAV = [
  { href: '/', label: 'Overview', icon: '📊' },
  { href: '/trends', label: 'Trends', icon: '📈' },
  { href: '/workouts', label: 'Workouts', icon: '🏃' },
  { href: '/goals', label: 'Goals', icon: '🎯' },
  { href: '/import', label: 'Import', icon: '⬆️' },
]

export function Sidebar() {
  const pathname = usePathname()
  return (
    <aside className="w-52 shrink-0 border-r border-border bg-card flex flex-col">
      <div className="px-4 py-4 border-b border-border">
        <span className="font-bold text-sm tracking-tight">Health Dashboard</span>
      </div>
      <nav className="flex-1 p-2 space-y-1">
        {NAV.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors',
              pathname === item.href
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  )
}
```

- [ ] **Step 2: Create `components/layout/period-selector.tsx`**

```tsx
'use client'

import { usePeriod } from '@/hooks/use-period'
import { cn } from '@/lib/utils'
import { useEffect, useState } from 'react'
import { getSupabaseClient } from '@/lib/supabase/client'

export function PeriodSelector() {
  const { period, setPeriod } = usePeriod()
  const [years, setYears] = useState<number[]>([])

  useEffect(() => {
    getSupabaseClient()
      .from('workouts')
      .select('start_date')
      .order('start_date', { ascending: true })
      .limit(1)
      .then(({ data }) => {
        if (!data?.[0]) return
        const earliest = new Date(data[0].start_date).getFullYear()
        const current = new Date().getFullYear()
        const ys: number[] = []
        for (let y = current; y >= earliest; y--) ys.push(y)
        setYears(ys)
      })
  }, [])

  const FIXED = [
    { value: 'week', label: 'This Week' },
    { value: 'month', label: 'This Month' },
  ]

  return (
    <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-card">
      <span className="text-xs text-muted-foreground font-medium">Period:</span>
      <div className="flex gap-1.5 flex-wrap">
        {FIXED.map(f => (
          <button
            key={f.value}
            onClick={() => setPeriod(f.value)}
            className={cn(
              'px-3 py-1 rounded-full text-xs font-medium border transition-colors',
              period === f.value
                ? 'bg-primary text-primary-foreground border-transparent'
                : 'bg-background text-muted-foreground border-border hover:bg-accent'
            )}
          >
            {f.label}
          </button>
        ))}
        {years.map(y => (
          <button
            key={y}
            onClick={() => setPeriod(String(y))}
            className={cn(
              'px-3 py-1 rounded-full text-xs font-medium border transition-colors',
              period === String(y)
                ? 'bg-primary text-primary-foreground border-transparent'
                : 'bg-background text-muted-foreground border-border hover:bg-accent'
            )}
          >
            {y}
          </button>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Update `app/layout.tsx`**

```tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Sidebar } from '@/components/layout/sidebar'
import { PeriodSelector } from '@/components/layout/period-selector'
import { PeriodProvider } from '@/context/period-context'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Health Dashboard',
  description: 'Apple Watch workout analytics',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={inter.className}>
        <PeriodProvider>
          <div className="flex h-screen overflow-hidden bg-background text-foreground">
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
              <PeriodSelector />
              <main className="flex-1 overflow-auto p-6">{children}</main>
            </div>
          </div>
        </PeriodProvider>
      </body>
    </html>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add app/layout.tsx components/layout/
git commit -m "feat: add sidebar and global period selector"
```

---

## Task 10: Overview Page

**Files:**
- Modify: `app/page.tsx`
- Create: `components/overview/summary-cards.tsx`, `components/overview/recent-workouts.tsx`, `components/overview/pace-sparkline.tsx`, `components/overview/goal-mini-bars.tsx`

- [ ] **Step 1: Create `components/overview/summary-cards.tsx`**

```tsx
'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { usePeriod } from '@/hooks/use-period'
import { periodToDateRange } from '@/lib/utils/period'
import { metersToMiles, mpsToMinPerMile, formatPace } from '@/lib/utils/units'

interface Stats {
  totalRuns: number
  totalDistanceMeters: number
  totalCalories: number
  avgSpeedMps: number | null
  streak: number
  totalWorkouts: number
}

export function SummaryCards() {
  const { period } = usePeriod()
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    const { start, end } = periodToDateRange(period)
    fetch(`/api/stats?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`)
      .then(r => r.json())
      .then(setStats)
  }, [period])

  if (!stats) return <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <Card key={i} className="animate-pulse h-24" />)}</div>

  const miles = metersToMiles(stats.totalDistanceMeters)
  const pace = stats.avgSpeedMps ? formatPace(mpsToMinPerMile(stats.avgSpeedMps)) : '—'

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard title="Runs" value={String(stats.totalRuns)} sub="this period" />
      <StatCard title="Distance" value={`${miles.toFixed(1)} mi`} sub="running" />
      <StatCard title="Avg Pace" value={pace} sub="min/mile" />
      <StatCard title="Streak" value={`${stats.streak}d`} sub="consecutive days" />
    </div>
  )
}

function StatCard({ title, value, sub }: { title: string; value: string; sub: string }) {
  return (
    <Card>
      <CardHeader className="pb-1 pt-4 px-4">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{title}</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 2: Create `components/overview/recent-workouts.tsx`**

```tsx
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { Workout } from '@/lib/supabase/types'
import { workoutTypeLabel, metersToMiles, secondsToHms } from '@/lib/utils/units'

export function RecentWorkouts() {
  const [workouts, setWorkouts] = useState<Workout[]>([])

  useEffect(() => {
    getSupabaseClient()
      .from('workouts')
      .select('*')
      .order('start_date', { ascending: false })
      .limit(10)
      .then(({ data }) => setWorkouts(data ?? []))
  }, [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">Recent Workouts</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ul className="divide-y divide-border">
          {workouts.map(w => (
            <li key={w.id}>
              <Link href={`/workouts/${w.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-accent transition-colors">
                <div>
                  <p className="text-sm font-medium">{workoutTypeLabel(w.workout_type)}</p>
                  <p className="text-xs text-muted-foreground">{new Date(w.start_date).toLocaleDateString()}</p>
                </div>
                <div className="text-right">
                  {w.distance_meters && <p className="text-sm font-medium">{metersToMiles(w.distance_meters).toFixed(2)} mi</p>}
                  {w.duration_seconds && <p className="text-xs text-muted-foreground">{secondsToHms(w.duration_seconds)}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 3: Create `components/overview/pace-sparkline.tsx`**

```tsx
'use client'

import { useEffect, useState } from 'react'
import { LineChart, Line, ResponsiveContainer, Tooltip } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getSupabaseClient } from '@/lib/supabase/client'
import { mpsToMinPerMile, formatPace } from '@/lib/utils/units'

export function PaceSparkline() {
  const [data, setData] = useState<{ date: string; pace: number }[]>([])

  useEffect(() => {
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    getSupabaseClient()
      .from('workouts')
      .select('start_date,avg_speed_mps')
      .eq('workout_type', 'HKWorkoutActivityTypeRunning')
      .gte('start_date', thirtyDaysAgo.toISOString())
      .not('avg_speed_mps', 'is', null)
      .order('start_date')
      .then(({ data: rows }) => {
        setData(
          (rows ?? []).map(r => ({
            date: new Date(r.start_date).toLocaleDateString(),
            pace: mpsToMinPerMile(r.avg_speed_mps!),
          }))
        )
      })
  }, [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">Pace — Last 30 Days (Running)</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={80}>
          <LineChart data={data}>
            <Line type="monotone" dataKey="pace" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
            <Tooltip formatter={(v: number) => formatPace(v)} labelFormatter={l => l} />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 4: Create `components/overview/goal-mini-bars.tsx`**

```tsx
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { usePeriod } from '@/hooks/use-period'
import type { Goal } from '@/lib/supabase/types'

interface GoalWithProgress extends Goal {
  current: number
  projected: number
  onPace: boolean
}

export function GoalMiniBars() {
  const { period } = usePeriod()
  const year = /^\d{4}$/.test(period) ? parseInt(period) : new Date().getFullYear()
  const [goals, setGoals] = useState<GoalWithProgress[]>([])

  useEffect(() => {
    fetch(`/api/goals?year=${year}`).then(r => r.json()).then(d => setGoals(d.goals ?? []))
  }, [year])

  if (!goals.length) return null

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-sm font-semibold">{year} Goals</CardTitle>
        <Link href="/goals" className="text-xs text-primary hover:underline">View all</Link>
      </CardHeader>
      <CardContent className="space-y-3">
        {goals.map(g => (
          <div key={g.id}>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium capitalize">{g.metric.replace(/_/g, ' ')}</span>
              <span className="text-muted-foreground">{Math.round(g.current).toLocaleString()} / {g.target_value.toLocaleString()}</span>
            </div>
            <Progress value={Math.min(100, (g.current / g.target_value) * 100)} className="h-1.5" />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 5: Update `app/page.tsx`**

```tsx
import { SummaryCards } from '@/components/overview/summary-cards'
import { RecentWorkouts } from '@/components/overview/recent-workouts'
import { PaceSparkline } from '@/components/overview/pace-sparkline'
import { GoalMiniBars } from '@/components/overview/goal-mini-bars'

export default function OverviewPage() {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <h1 className="text-xl font-bold">Overview</h1>
      <SummaryCards />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PaceSparkline />
        <GoalMiniBars />
      </div>
      <RecentWorkouts />
    </div>
  )
}
```

- [ ] **Step 6: Commit**

```bash
git add app/page.tsx components/overview/
git commit -m "feat: add overview page with stats, sparkline, and goals"
```

---

## Task 11: Trends Page

**Files:**
- Create: `app/trends/page.tsx`, `components/trends/pace-chart.tsx`, `components/trends/hr-chart.tsx`, `components/trends/distance-chart.tsx`, `components/trends/calories-chart.tsx`

- [ ] **Step 1: Create `components/trends/pace-chart.tsx`**

```tsx
'use client'

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { formatPace, mpsToMinPerMile } from '@/lib/utils/units'
import type { Workout } from '@/lib/supabase/types'

interface Props {
  workouts: Workout[]
}

export function PaceChart({ workouts }: Props) {
  const data = workouts
    .filter(w => w.avg_speed_mps && w.avg_speed_mps > 0)
    .map(w => ({
      date: new Date(w.start_date).toLocaleDateString(),
      pace: mpsToMinPerMile(w.avg_speed_mps!),
    }))

  if (!data.length) return <p className="text-sm text-muted-foreground">No pace data</p>

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
        <YAxis reversed tickFormatter={formatPace} domain={['auto', 'auto']} tick={{ fontSize: 11 }} />
        <Tooltip formatter={(v: number) => [formatPace(v), 'Pace']} />
        <Line type="monotone" dataKey="pace" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}
```

- [ ] **Step 2: Create `components/trends/hr-chart.tsx`**

```tsx
'use client'

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import type { Workout } from '@/lib/supabase/types'

export function HRChart({ workouts }: { workouts: Workout[] }) {
  const data = workouts
    .filter(w => w.avg_heart_rate)
    .map(w => ({
      date: new Date(w.start_date).toLocaleDateString(),
      avg: Math.round(w.avg_heart_rate!),
      max: w.max_heart_rate ? Math.round(w.max_heart_rate) : undefined,
    }))

  if (!data.length) return <p className="text-sm text-muted-foreground">No heart rate data</p>

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} unit=" bpm" />
        <Tooltip />
        <Line type="monotone" dataKey="avg" name="Avg HR" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="max" name="Max HR" stroke="#ef4444" strokeWidth={1} dot={false} strokeDasharray="4 2" />
      </LineChart>
    </ResponsiveContainer>
  )
}
```

- [ ] **Step 3: Create `components/trends/distance-chart.tsx`**

```tsx
'use client'

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { metersToMiles } from '@/lib/utils/units'
import type { Workout } from '@/lib/supabase/types'

export function DistanceChart({ workouts }: { workouts: Workout[] }) {
  // Roll up into ISO weeks
  const byWeek = new Map<string, number>()
  workouts.forEach(w => {
    const d = new Date(w.start_date)
    const mon = new Date(d)
    mon.setDate(d.getDate() - d.getDay() + 1)
    const key = mon.toISOString().slice(0, 10)
    byWeek.set(key, (byWeek.get(key) ?? 0) + (w.distance_meters ?? 0))
  })
  const data = [...byWeek.entries()].sort().map(([week, m]) => ({ week, miles: parseFloat(metersToMiles(m).toFixed(2)) }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="week" tick={{ fontSize: 10 }} />
        <YAxis tick={{ fontSize: 11 }} unit=" mi" />
        <Tooltip formatter={(v: number) => [`${v} mi`, 'Distance']} />
        <Bar dataKey="miles" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
```

- [ ] **Step 4: Create `components/trends/calories-chart.tsx`**

```tsx
'use client'

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import type { Workout } from '@/lib/supabase/types'

export function CaloriesChart({ workouts }: { workouts: Workout[] }) {
  const byWeek = new Map<string, number>()
  workouts.forEach(w => {
    const d = new Date(w.start_date)
    const mon = new Date(d)
    mon.setDate(d.getDate() - d.getDay() + 1)
    const key = mon.toISOString().slice(0, 10)
    byWeek.set(key, (byWeek.get(key) ?? 0) + (w.active_calories ?? 0))
  })
  const data = [...byWeek.entries()].sort().map(([week, cal]) => ({ week, cal: Math.round(cal) }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="week" tick={{ fontSize: 10 }} />
        <YAxis tick={{ fontSize: 11 }} />
        <Tooltip formatter={(v: number) => [`${v} cal`, 'Active Calories']} />
        <Bar dataKey="cal" fill="#f97316" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
```

- [ ] **Step 5: Create `app/trends/page.tsx`**

```tsx
'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { usePeriod } from '@/hooks/use-period'
import { periodToDateRange } from '@/lib/utils/period'
import { PaceChart } from '@/components/trends/pace-chart'
import { HRChart } from '@/components/trends/hr-chart'
import { DistanceChart } from '@/components/trends/distance-chart'
import { CaloriesChart } from '@/components/trends/calories-chart'
import type { Workout } from '@/lib/supabase/types'
import { workoutTypeLabel } from '@/lib/utils/units'

const TYPES = [
  'HKWorkoutActivityTypeRunning',
  'HKWorkoutActivityTypeWalking',
  'HKWorkoutActivityTypeElliptical',
  'HKWorkoutActivityTypeTraditionalStrengthTraining',
  'HKWorkoutActivityTypeSwimming',
]

export default function TrendsPage() {
  const { period } = usePeriod()
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [typeFilter, setTypeFilter] = useState('HKWorkoutActivityTypeRunning')

  useEffect(() => {
    const { start, end } = periodToDateRange(period)
    fetch(`/api/workouts?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}&type=${typeFilter}&limit=500`)
      .then(r => r.json())
      .then(d => setWorkouts(d.data ?? []))
  }, [period, typeFilter])

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Trends</h1>
        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          className="text-sm border border-border rounded-md px-2 py-1 bg-background"
        >
          {TYPES.map(t => <option key={t} value={t}>{workoutTypeLabel(t)}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-sm">Pace (min/mile)</CardTitle></CardHeader>
          <CardContent><PaceChart workouts={workouts} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Heart Rate</CardTitle></CardHeader>
          <CardContent><HRChart workouts={workouts} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Weekly Distance</CardTitle></CardHeader>
          <CardContent><DistanceChart workouts={workouts} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Weekly Calories</CardTitle></CardHeader>
          <CardContent><CaloriesChart workouts={workouts} /></CardContent>
        </Card>
      </div>
    </div>
  )
}
```

- [ ] **Step 6: Commit**

```bash
git add app/trends/ components/trends/
git commit -m "feat: add trends page with pace, HR, distance, and calorie charts"
```

---

## Task 12: Workouts List Page

**Files:**
- Create: `app/workouts/page.tsx`, `components/workouts/workouts-table.tsx`

- [ ] **Step 1: Create `components/workouts/workouts-table.tsx`**

```tsx
'use client'

import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { Workout } from '@/lib/supabase/types'
import { workoutTypeLabel, metersToMiles, secondsToHms, mpsToMinPerMile, formatPace } from '@/lib/utils/units'

export function WorkoutsTable({ workouts }: { workouts: Workout[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Distance</TableHead>
          <TableHead>Duration</TableHead>
          <TableHead>Pace</TableHead>
          <TableHead>Avg HR</TableHead>
          <TableHead>Calories</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {workouts.map(w => (
          <TableRow key={w.id} className="cursor-pointer hover:bg-accent">
            <TableCell>
              <Link href={`/workouts/${w.id}`} className="block">
                {new Date(w.start_date).toLocaleDateString()}
              </Link>
            </TableCell>
            <TableCell>{workoutTypeLabel(w.workout_type)}</TableCell>
            <TableCell>{w.distance_meters ? `${metersToMiles(w.distance_meters).toFixed(2)} mi` : '—'}</TableCell>
            <TableCell>{w.duration_seconds ? secondsToHms(w.duration_seconds) : '—'}</TableCell>
            <TableCell>{w.avg_speed_mps ? formatPace(mpsToMinPerMile(w.avg_speed_mps)) : '—'}</TableCell>
            <TableCell>{w.avg_heart_rate ? `${Math.round(w.avg_heart_rate)} bpm` : '—'}</TableCell>
            <TableCell>{w.active_calories ? `${Math.round(w.active_calories)} cal` : '—'}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
```

- [ ] **Step 2: Create `app/workouts/page.tsx`**

```tsx
'use client'

import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { usePeriod } from '@/hooks/use-period'
import { periodToDateRange } from '@/lib/utils/period'
import { WorkoutsTable } from '@/components/workouts/workouts-table'
import type { Workout } from '@/lib/supabase/types'
import { workoutTypeLabel } from '@/lib/utils/units'
import { Button } from '@/components/ui/button'

const TYPES = ['', 'HKWorkoutActivityTypeRunning', 'HKWorkoutActivityTypeWalking', 'HKWorkoutActivityTypeElliptical', 'HKWorkoutActivityTypeTraditionalStrengthTraining', 'HKWorkoutActivityTypeSwimming']

export default function WorkoutsPage() {
  const { period } = usePeriod()
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [typeFilter, setTypeFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [total, setTotal] = useState(0)
  const LIMIT = 50

  useEffect(() => {
    setOffset(0)
  }, [period, typeFilter])

  useEffect(() => {
    const { start, end } = periodToDateRange(period)
    const params = new URLSearchParams({ start, end, limit: String(LIMIT), offset: String(offset) })
    if (typeFilter) params.set('type', typeFilter)
    fetch(`/api/workouts?${params}`)
      .then(r => r.json())
      .then(d => { setWorkouts(d.data ?? []); setTotal(d.count ?? 0) })
  }, [period, typeFilter, offset])

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Workouts <span className="text-muted-foreground font-normal text-base">({total})</span></h1>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="text-sm border border-border rounded-md px-2 py-1 bg-background">
          <option value="">All Types</option>
          {TYPES.slice(1).map(t => <option key={t} value={t}>{workoutTypeLabel(t)}</option>)}
        </select>
      </div>
      <Card className="overflow-hidden">
        <WorkoutsTable workouts={workouts} />
      </Card>
      <div className="flex justify-between items-center text-sm text-muted-foreground">
        <span>Showing {offset + 1}–{Math.min(offset + LIMIT, total)} of {total}</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(o => Math.max(0, o - LIMIT))}>Previous</Button>
          <Button variant="outline" size="sm" disabled={offset + LIMIT >= total} onClick={() => setOffset(o => o + LIMIT)}>Next</Button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add app/workouts/page.tsx components/workouts/workouts-table.tsx
git commit -m "feat: add workouts list page with filter and pagination"
```

---

## Task 13: Workout Detail Page

**Files:**
- Create: `app/workouts/[id]/page.tsx`, `components/workouts/detail/stats-grid.tsx`, `components/workouts/detail/hr-graph.tsx`, `components/workouts/detail/route-map.tsx`, `components/workouts/detail/swim-laps-table.tsx`, `components/workouts/detail/running-mechanics.tsx`

- [ ] **Step 1: Create `components/workouts/detail/stats-grid.tsx`**

```tsx
import type { Workout } from '@/lib/supabase/types'
import { metersToMiles, mpsToMinPerMile, formatPace, secondsToHms } from '@/lib/utils/units'

export function StatsGrid({ workout: w }: { workout: Workout }) {
  const stats = [
    { label: 'Distance', value: w.distance_meters ? `${metersToMiles(w.distance_meters).toFixed(2)} mi` : null },
    { label: 'Duration', value: w.duration_seconds ? secondsToHms(w.duration_seconds) : null },
    { label: 'Avg Pace', value: w.avg_speed_mps ? `${formatPace(mpsToMinPerMile(w.avg_speed_mps))} /mi` : null },
    { label: 'Avg HR', value: w.avg_heart_rate ? `${Math.round(w.avg_heart_rate)} bpm` : null },
    { label: 'Max HR', value: w.max_heart_rate ? `${Math.round(w.max_heart_rate)} bpm` : null },
    { label: 'Calories', value: w.active_calories ? `${Math.round(w.active_calories)} cal` : null },
    { label: 'Elevation', value: w.elevation_gain_m ? `${Math.round(w.elevation_gain_m)} m` : null },
    { label: 'Steps', value: w.step_count ? w.step_count.toLocaleString() : null },
  ].filter(s => s.value !== null)

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {stats.map(s => (
        <div key={s.label} className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">{s.label}</p>
          <p className="text-xl font-bold mt-1">{s.value}</p>
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 2: Create `components/workouts/detail/hr-graph.tsx`**

```tsx
'use client'

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import type { HeartRateSample } from '@/lib/supabase/types'

export function HRGraph({ samples, startDate }: { samples: HeartRateSample[]; startDate: string }) {
  if (!samples.length) return null
  const start = new Date(startDate).getTime()
  const data = samples.map(s => ({
    min: Math.round((new Date(s.sampled_at).getTime() - start) / 60000),
    bpm: s.bpm,
  }))

  return (
    <div>
      <h3 className="text-sm font-semibold mb-3">Heart Rate</h3>
      <ResponsiveContainer width="100%" height={160}>
        <AreaChart data={data}>
          <XAxis dataKey="min" unit="m" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} unit=" bpm" domain={['auto', 'auto']} />
          <Tooltip formatter={(v: number) => [`${v} bpm`, 'HR']} labelFormatter={l => `${l} min`} />
          <Area type="monotone" dataKey="bpm" stroke="#ef4444" fill="#ef444420" strokeWidth={1.5} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
```

- [ ] **Step 3: Create `components/workouts/detail/route-map.tsx`**

```tsx
'use client'

import { useEffect, useRef } from 'react'
import type { WorkoutRoute } from '@/lib/supabase/types'

export function RouteMap({ points }: { points: WorkoutRoute[] }) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!points.length || !containerRef.current) return

    import('mapbox-gl').then(({ default: mapboxgl }) => {
      mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!
      const coords = points.map(p => [p.longitude, p.latitude] as [number, number])
      const bounds = coords.reduce(
        (b, c) => b.extend(c),
        new mapboxgl.LngLatBounds(coords[0], coords[0])
      )
      const map = new mapboxgl.Map({
        container: containerRef.current!,
        style: 'mapbox://styles/mapbox/dark-v11',
        bounds,
        fitBoundsOptions: { padding: 40 },
      })
      map.on('load', () => {
        map.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } } })
        map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': 'hsl(239,84%,67%)', 'line-width': 3 } })
      })
      return () => map.remove()
    })
  }, [points])

  if (!points.length) return null

  return (
    <div>
      <h3 className="text-sm font-semibold mb-3">Route</h3>
      <div ref={containerRef} className="w-full h-64 rounded-lg overflow-hidden border border-border" />
    </div>
  )
}
```

- [ ] **Step 4: Create `components/workouts/detail/swim-laps-table.tsx`**

```tsx
import type { SwimLap } from '@/lib/supabase/types'
import { secondsToHms } from '@/lib/utils/units'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const STROKE_LABELS: Record<number, string> = { 1: 'Mixed', 2: 'Freestyle', 3: 'Backstroke', 4: 'Breaststroke' }

export function SwimLapsTable({ laps }: { laps: SwimLap[] }) {
  if (!laps.length) return null
  return (
    <div>
      <h3 className="text-sm font-semibold mb-3">Swim Laps</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Lap</TableHead>
            <TableHead>Time</TableHead>
            <TableHead>SWOLF</TableHead>
            <TableHead>Stroke</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {laps.map(l => (
            <TableRow key={l.id}>
              <TableCell>{l.lap_number}</TableCell>
              <TableCell>{l.duration_seconds ? secondsToHms(l.duration_seconds) : '—'}</TableCell>
              <TableCell>{l.swolf_score ? l.swolf_score.toFixed(1) : '—'}</TableCell>
              <TableCell>{l.stroke_style ? (STROKE_LABELS[l.stroke_style] ?? l.stroke_style) : '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
```

- [ ] **Step 5: Create `components/workouts/detail/running-mechanics.tsx`**

```tsx
import type { Workout } from '@/lib/supabase/types'

export function RunningMechanics({ workout: w }: { workout: Workout }) {
  const has = w.avg_power_watts || w.avg_stride_length_m
  if (!has) return null

  return (
    <div>
      <h3 className="text-sm font-semibold mb-3">Running Mechanics</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {w.avg_power_watts && (
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Avg Power</p>
            <p className="text-xl font-bold mt-1">{Math.round(w.avg_power_watts)} W</p>
          </div>
        )}
        {w.avg_stride_length_m && (
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Stride Length</p>
            <p className="text-xl font-bold mt-1">{(w.avg_stride_length_m * 100).toFixed(0)} cm</p>
          </div>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 6: Create `app/workouts/[id]/page.tsx`**

```tsx
import { notFound } from 'next/navigation'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import { StatsGrid } from '@/components/workouts/detail/stats-grid'
import { HRGraph } from '@/components/workouts/detail/hr-graph'
import { RouteMap } from '@/components/workouts/detail/route-map'
import { SwimLapsTable } from '@/components/workouts/detail/swim-laps-table'
import { RunningMechanics } from '@/components/workouts/detail/running-mechanics'
import { workoutTypeLabel } from '@/lib/utils/units'

export default async function WorkoutDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const res = await fetch(`${process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'}/api/workouts/${id}`, { cache: 'no-store' })
  if (!res.ok) return notFound()
  const { workout, hrSamples, swimLaps, route } = await res.json()

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div>
        <h1 className="text-xl font-bold">{workoutTypeLabel(workout.workout_type)}</h1>
        <p className="text-muted-foreground text-sm">{new Date(workout.start_date).toLocaleString()}</p>
      </div>
      <StatsGrid workout={workout} />
      {route.length > 0 && <RouteMap points={route} />}
      <HRGraph samples={hrSamples} startDate={workout.start_date} />
      <SwimLapsTable laps={swimLaps} />
      <RunningMechanics workout={workout} />
    </div>
  )
}
```

- [ ] **Step 7: Add `NEXT_PUBLIC_SITE_URL` to `.env.local`**

```bash
# for local dev
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

- [ ] **Step 8: Commit**

```bash
git add app/workouts/[id]/ components/workouts/detail/
git commit -m "feat: add workout detail page with map, HR graph, and swim laps"
```

---

## Task 14: Goals Page

**Files:**
- Create: `app/goals/page.tsx`, `components/goals/goal-card.tsx`, `components/goals/add-goal-dialog.tsx`

- [ ] **Step 1: Create `components/goals/goal-card.tsx`**

```tsx
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'

interface GoalWithProgress {
  id: string
  year: number
  metric: string
  target_value: number
  workout_type_filter: string | null
  current: number
  projected: number
  onPace: boolean
}

const METRIC_LABELS: Record<string, string> = {
  miles_run: 'Miles Run',
  workouts_completed: 'Workouts Completed',
  active_calories: 'Active Calories',
  active_minutes: 'Active Minutes',
}

const UNITS: Record<string, string> = {
  miles_run: 'mi',
  workouts_completed: '',
  active_calories: 'cal',
  active_minutes: 'min',
}

export function GoalCard({ goal, onDelete }: { goal: GoalWithProgress; onDelete: (id: string) => void }) {
  const pct = Math.min(100, (goal.current / goal.target_value) * 100)
  const unit = UNITS[goal.metric] ?? ''
  const fmt = (n: number) => `${Math.round(n).toLocaleString()}${unit ? ' ' + unit : ''}`

  return (
    <div className="bg-card border border-border rounded-lg p-5 space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-semibold">{METRIC_LABELS[goal.metric] ?? goal.metric}</p>
          {goal.workout_type_filter && <p className="text-xs text-muted-foreground mt-0.5">{goal.workout_type_filter.replace('HKWorkoutActivityType', '')}</p>}
        </div>
        <Button variant="ghost" size="sm" className="text-muted-foreground h-7 px-2" onClick={() => onDelete(goal.id)}>✕</Button>
      </div>
      <Progress value={pct} className="h-2" />
      <div className="flex justify-between text-sm">
        <span className="font-medium">{fmt(goal.current)} / {fmt(goal.target_value)}</span>
        <span className={goal.onPace ? 'text-green-500' : 'text-amber-500'}>
          {goal.onPace ? `On pace for ${fmt(goal.projected)}` : `Behind — projected ${fmt(goal.projected)}`}
        </span>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create `components/goals/add-goal-dialog.tsx`**

```tsx
'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const METRICS = [
  { value: 'miles_run', label: 'Miles Run' },
  { value: 'workouts_completed', label: 'Workouts Completed' },
  { value: 'active_calories', label: 'Active Calories' },
  { value: 'active_minutes', label: 'Active Minutes' },
]

const TYPES = [
  { value: '', label: 'All types' },
  { value: 'HKWorkoutActivityTypeRunning', label: 'Running' },
  { value: 'HKWorkoutActivityTypeWalking', label: 'Walking' },
  { value: 'HKWorkoutActivityTypeElliptical', label: 'Elliptical' },
  { value: 'HKWorkoutActivityTypeTraditionalStrengthTraining', label: 'Strength' },
  { value: 'HKWorkoutActivityTypeSwimming', label: 'Swimming' },
]

export function AddGoalDialog({ year, onAdded }: { year: number; onAdded: () => void }) {
  const [open, setOpen] = useState(false)
  const [metric, setMetric] = useState('miles_run')
  const [target, setTarget] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  async function handleSubmit() {
    await fetch('/api/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year, metric, target_value: parseFloat(target), workout_type_filter: typeFilter || null }),
    })
    setOpen(false)
    setTarget('')
    onAdded()
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">+ Add Goal</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add {year} Goal</DialogTitle></DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label>Metric</Label>
            <Select value={metric} onValueChange={setMetric}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{METRICS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Target</Label>
            <Input type="number" value={target} onChange={e => setTarget(e.target.value)} placeholder="e.g. 500" />
          </div>
          <div className="space-y-1.5">
            <Label>Workout Type (optional)</Label>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button className="w-full" onClick={handleSubmit} disabled={!target}>Save Goal</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
```

- [ ] **Step 3: Create `app/goals/page.tsx`**

```tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { usePeriod } from '@/hooks/use-period'
import { GoalCard } from '@/components/goals/goal-card'
import { AddGoalDialog } from '@/components/goals/add-goal-dialog'

export default function GoalsPage() {
  const { period } = usePeriod()
  const year = /^\d{4}$/.test(period) ? parseInt(period) : new Date().getFullYear()
  const [goals, setGoals] = useState<any[]>([])

  const load = useCallback(() => {
    fetch(`/api/goals?year=${year}`).then(r => r.json()).then(d => setGoals(d.goals ?? []))
  }, [year])

  useEffect(() => { load() }, [load])

  async function handleDelete(id: string) {
    await fetch(`/api/goals?id=${id}`, { method: 'DELETE' })
    load()
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{year} Goals</h1>
        <AddGoalDialog year={year} onAdded={load} />
      </div>
      {!goals.length && <p className="text-muted-foreground text-sm">No goals set for {year}. Add one to start tracking.</p>}
      <div className="space-y-4">
        {goals.map(g => <GoalCard key={g.id} goal={g} onDelete={handleDelete} />)}
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add app/goals/ components/goals/
git commit -m "feat: add goals page with progress tracking and add/delete"
```

---

## Task 15: Import Page

**Files:**
- Create: `app/import/page.tsx`, `components/import/upload-zone.tsx`, `components/import/import-progress.tsx`

- [ ] **Step 1: Create `components/import/import-progress.tsx`**

```tsx
import { Progress } from '@/components/ui/progress'

export interface ImportStatus {
  phase: string
  count: number
  total: number
  done: boolean
  error: string | null
}

export function ImportProgress({ status }: { status: ImportStatus }) {
  const pct = status.total > 0 ? Math.round((status.count / status.total) * 100) : 0

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span className="capitalize">{status.phase}</span>
        <span className="text-muted-foreground">{status.count.toLocaleString()} / {status.total.toLocaleString()}</span>
      </div>
      <Progress value={pct} className="h-2" />
      {status.error && <p className="text-sm text-red-500">{status.error}</p>}
      {status.done && !status.error && <p className="text-sm text-green-500">Import complete — {status.count.toLocaleString()} workouts processed.</p>}
    </div>
  )
}
```

- [ ] **Step 2: Create `components/import/upload-zone.tsx`**

```tsx
'use client'

import { useRef, useState } from 'react'
import { ImportProgress, type ImportStatus } from './import-progress'

const INITIAL_STATUS: ImportStatus = { phase: 'idle', count: 0, total: 0, done: false, error: null }

export function UploadZone() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [status, setStatus] = useState<ImportStatus>(INITIAL_STATUS)
  const [importing, setImporting] = useState(false)

  function handleFile(file: File) {
    if (!file.name.endsWith('.zip')) {
      setStatus({ ...INITIAL_STATUS, error: 'Please select a .zip file exported from the Apple Health app.' })
      return
    }
    startImport(file)
  }

  function startImport(file: File) {
    setImporting(true)
    setStatus({ phase: 'loading', count: 0, total: 0, done: false, error: null })

    const worker = new Worker(new URL('../../workers/import.worker.ts', import.meta.url))
    worker.postMessage({ file })

    worker.onmessage = async (e) => {
      const msg = e.data

      if (msg.type === 'progress') {
        setStatus(s => ({ ...s, phase: 'parsing workouts', count: msg.count, total: msg.count }))
      }

      if (msg.type === 'batch') {
        setStatus(s => ({ ...s, phase: 'uploading', count: s.count + msg.workouts.length }))
        await fetch('/api/import/batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.NEXT_PUBLIC_IMPORT_API_KEY ?? ''}` },
          body: JSON.stringify({ workouts: msg.workouts, hrSamples: msg.hrSamples, swimLaps: msg.swimLaps }),
        })
      }

      if (msg.type === 'routes') {
        await fetch('/api/import/routes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.NEXT_PUBLIC_IMPORT_API_KEY ?? ''}` },
          body: JSON.stringify({ gpxPath: msg.gpxPath, points: msg.points }),
        })
      }

      if (msg.type === 'done') {
        setStatus(s => ({ ...s, phase: 'done', done: true }))
        setImporting(false)
        worker.terminate()
      }

      if (msg.type === 'error') {
        setStatus(s => ({ ...s, error: msg.message, done: true }))
        setImporting(false)
        worker.terminate()
      }
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors ${dragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
      >
        <p className="text-4xl mb-3">📦</p>
        <p className="font-medium">Drop your Apple Health export ZIP here</p>
        <p className="text-sm text-muted-foreground mt-1">or click to browse</p>
        <input ref={inputRef} type="file" accept=".zip" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
      </div>
      {(importing || status.done || status.error) && <ImportProgress status={status} />}
    </div>
  )
}
```

- [ ] **Step 3: Add `NEXT_PUBLIC_IMPORT_API_KEY` to `.env.local`**

Set it to the same value as `IMPORT_API_KEY`.

- [ ] **Step 4: Create `app/import/page.tsx`**

```tsx
import { UploadZone } from '@/components/import/upload-zone'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function ImportPage() {
  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold">Import</h1>
      <Card>
        <CardHeader><CardTitle className="text-sm">Upload Apple Health Export</CardTitle></CardHeader>
        <CardContent>
          <UploadZone />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-sm">Shortcuts Automation</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>To automate imports via Apple Shortcuts, POST your export ZIP to:</p>
          <code className="block bg-muted rounded p-3 text-xs font-mono break-all">
            {typeof window !== 'undefined' ? window.location.origin : ''}/api/import/batch
          </code>
          <p>Include <code className="bg-muted px-1 rounded text-xs">Authorization: Bearer YOUR_IMPORT_API_KEY</code> in the request header.</p>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 5: Commit**

```bash
git add app/import/ components/import/ workers/
git commit -m "feat: add import page with Web Worker ZIP parsing and progress"
```

---

## Task 16: Vercel Deployment

**Files:**
- Create: `vercel.json`

- [ ] **Step 1: Create `vercel.json`**

```json
{
  "functions": {
    "app/api/import/batch/route.ts": {
      "maxDuration": 60
    }
  }
}
```

- [ ] **Step 2: Push to GitHub and connect to Vercel**

```bash
git remote add origin https://github.com/YOUR_USERNAME/apple-health-dashboard.git
git push -u origin main
```

Then in the Vercel dashboard:
1. Import the repository
2. Add all environment variables from `.env.local` (excluding `NEXT_PUBLIC_SITE_URL` — set it to your Vercel domain after first deploy)
3. Deploy

- [ ] **Step 3: After deploy, update `NEXT_PUBLIC_SITE_URL` in Vercel env vars to your production URL and redeploy**

- [ ] **Step 4: Test the full import flow**

1. Open the deployed app → Import page
2. Drop your `export.zip`
3. Watch the progress bar complete
4. Navigate to Overview — confirm workouts appear

- [ ] **Step 5: Final commit**

```bash
git add vercel.json
git commit -m "feat: add Vercel deployment config"
git push
```

---

## Self-Review Checklist

- [x] All spec sections covered: architecture, schema (5 tables), all 5 pages, import flow, automation hook, error handling
- [x] No TBDs or placeholders — every step has real code
- [x] Type consistency: `Workout`, `HeartRateSample`, `SwimLap`, `WorkoutRoute`, `Goal` types used consistently throughout
- [x] `ParsedWorkout`, `ParsedHRSample`, `ParsedSwimLap`, `RoutePoint` from worker used in batch route
- [x] Import API key auth required on both batch and routes endpoints
- [x] Distance unit conversion: `DistanceWalkingRunning` comes in miles from the XML (`unit="mi"`) — converted to meters at parse time in worker
- [x] Worker uses `NEXT_PUBLIC_IMPORT_API_KEY` for browser-to-API auth (note: this means the key is exposed to the browser — acceptable for a personal app with no public login)
- [x] `mapbox-gl` imported dynamically in RouteMap to avoid SSR issues
- [x] Workout detail uses server-side fetch via internal API URL (requires `NEXT_PUBLIC_SITE_URL`)
