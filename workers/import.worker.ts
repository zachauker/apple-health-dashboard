import { Unzip, UnzipInflate } from 'fflate'
import sax from 'sax'

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface ParsedWorkout {
  workout_type: string
  source_name: string
  start_date: string // ISO string
  end_date: string // ISO string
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
  sampled_at: string // ISO string
  bpm: number
}

export interface ParsedSwimLap {
  workout_start: string // ISO string — used server-side to join to workout_id
  lap_number: number
  duration_seconds: number | null
  swolf_score: number | null
  stroke_style: number | null
}

export interface RoutePoint {
  latitude: number
  longitude: number
  altitude_m: number | null
  recorded_at: string // ISO string
}

export type WorkerOutEvent =
  | { type: 'progress'; phase: string; count: number }
  | {
      type: 'batch'
      workouts: ParsedWorkout[]
      hrSamples: ParsedHRSample[]
      swimLaps: ParsedSwimLap[]
    }
  | { type: 'routes'; gpxPath: string; workoutStartDate: string; points: RoutePoint[] }
  | { type: 'done'; total: number }
  | { type: 'error'; message: string }

// ---------------------------------------------------------------------------
// Internal parsing state types
// ---------------------------------------------------------------------------

interface WorkoutInProgress {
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
  laps: ParsedSwimLap[]
  lapCounter: number
}

interface LapInProgress {
  duration_seconds: number | null
  swolf_score: number | null
  stroke_style: number | null
}

// ---------------------------------------------------------------------------
// safeIso — parse a date string safely, falling back to epoch on invalid input
// ---------------------------------------------------------------------------

function safeIso(raw: string): string {
  const d = new Date(raw)
  return isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString()
}

// ---------------------------------------------------------------------------
// parseGpx
// ---------------------------------------------------------------------------

function parseGpx(gpxText: string): RoutePoint[] {
  const parser = sax.parser(true)
  const points: RoutePoint[] = []

  let currentPoint: Partial<RoutePoint> | null = null
  let currentElement: string | null = null

  parser.onopentag = (node) => {
    const attrs = node.attributes as Record<string, string>

    if (node.name === 'trkpt') {
      const lat = parseFloat(attrs['lat'] ?? 'NaN')
      const lon = parseFloat(attrs['lon'] ?? 'NaN')
      if (!isNaN(lat) && !isNaN(lon)) {
        currentPoint = {
          latitude: lat,
          longitude: lon,
          altitude_m: null,
          recorded_at: '',
        }
      }
      return
    }

    if (currentPoint !== null) {
      currentElement = node.name
    }
  }

  parser.ontext = (text) => {
    if (currentPoint === null) return
    const trimmed = text.trim()
    if (!trimmed) return

    if (currentElement === 'ele') {
      const alt = parseFloat(trimmed)
      currentPoint.altitude_m = isNaN(alt) ? null : alt
    } else if (currentElement === 'time') {
      currentPoint.recorded_at = safeIso(trimmed)
    }
  }

  parser.onclosetag = (name) => {
    if (name === 'trkpt' && currentPoint !== null) {
      if (currentPoint.recorded_at) {
        points.push(currentPoint as RoutePoint)
      }
      currentPoint = null
      currentElement = null
      return
    }
    if (currentPoint !== null && name === currentElement) {
      currentElement = null
    }
  }

  parser.onerror = (err) => {
    parser.error = null as unknown as Error
    parser.resume()
    console.warn('[import.worker] GPX SAX parse error (continuing):', err.message)
  }

  parser.write(gpxText).close()

  return points
}

// ---------------------------------------------------------------------------
// HR sample batching helper
// ---------------------------------------------------------------------------

function hrSamplesForWorkouts(
  allHrSamples: ParsedHRSample[],
  workoutBatch: ParsedWorkout[],
): ParsedHRSample[] {
  if (workoutBatch.length === 0) return []

  // Compute batch time window
  let minStart = workoutBatch[0].start_date
  let maxEnd = workoutBatch[0].end_date

  for (const w of workoutBatch) {
    if (w.start_date < minStart) minStart = w.start_date
    if (w.end_date > maxEnd) maxEnd = w.end_date
  }

  return allHrSamples.filter(
    (s) => s.sampled_at >= minStart && s.sampled_at <= maxEnd,
  )
}

// ---------------------------------------------------------------------------
// Main worker message handler
// ---------------------------------------------------------------------------

self.onmessage = async (e: MessageEvent) => {
  const file: File = e.data.file

  try {
    // Collected results, populated by the SAX parser as the ZIP streams
    const workouts: ParsedWorkout[] = []
    const hrSamples: ParsedHRSample[] = []
    const swimLaps: ParsedSwimLap[] = []

    // SAX nesting state
    let currentWorkout: WorkoutInProgress | null = null
    let currentLap: LapInProgress | null = null
    let insideWorkoutEvent = false

    // GPX chunks collected during streaming (GPX files are small, ~100-500 KB each)
    const gpxChunks: Record<string, Uint8Array[]> = {}

    // Track whether export.xml was found
    let exportXmlFound = false

    // TextDecoder in streaming mode for multi-byte char safety
    const xmlDecoder = new TextDecoder('utf-8')

    // Build the SAX parser and wire up all handlers
    const saxParser = sax.parser(true /* strict */)

    saxParser.onopentag = (node) => {
      const attrs = node.attributes as Record<string, string>

      if (node.name === 'Workout') {
        const startRaw = attrs['startDate'] ?? ''
        const endRaw = attrs['endDate'] ?? ''
        const durationMin = parseFloat(attrs['duration'] ?? 'NaN')

        currentWorkout = {
          workout_type: attrs['workoutActivityType'] ?? '',
          source_name: attrs['sourceName'] ?? '',
          start_date: safeIso(startRaw),
          end_date: safeIso(endRaw),
          duration_seconds: isNaN(durationMin) ? null : durationMin * 60,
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
          laps: [],
          lapCounter: 0,
        }
        insideWorkoutEvent = false
        return
      }

      if (currentWorkout !== null) {
        if (node.name === 'WorkoutEvent') {
          if (attrs['type'] === 'HKWorkoutEventTypeLap') {
            insideWorkoutEvent = true
            currentWorkout.lapCounter += 1
            const durMin = parseFloat(attrs['duration'] ?? 'NaN')
            currentLap = {
              duration_seconds: isNaN(durMin) ? null : durMin * 60,
              swolf_score: null,
              stroke_style: null,
            }
          }
          return
        }

        if (node.name === 'MetadataEntry') {
          const key = attrs['key'] ?? ''
          const value = attrs['value'] ?? ''

          if (insideWorkoutEvent && currentLap !== null) {
            // MetadataEntry inside a WorkoutEvent lap
            if (key === 'HKSWOLFScore') {
              currentLap.swolf_score = parseFloat(value)
            } else if (key === 'HKSwimmingStrokeStyle') {
              currentLap.stroke_style = parseInt(value, 10)
            }
          } else {
            // MetadataEntry directly on the Workout
            if (key === 'HKIndoorWorkout') {
              currentWorkout.indoor = value === '1'
            } else if (key === 'HKElevationAscended') {
              // value is like "1891 cm" — strip non-numeric suffix
              const cm = parseFloat(value)
              currentWorkout.elevation_gain_m = isNaN(cm) ? null : cm / 100
            } else if (key === 'HKLapLength') {
              // value is like "22.86 m"
              const m = parseFloat(value)
              currentWorkout.swim_pool_length_m = isNaN(m) ? null : m
            }
          }
          return
        }

        if (node.name === 'WorkoutStatistics') {
          const type = attrs['type'] ?? ''
          const unit = attrs['unit'] ?? ''
          const sum = attrs['sum'] ?? ''
          const average = attrs['average'] ?? ''
          const minimum = attrs['minimum'] ?? ''
          const maximum = attrs['maximum'] ?? ''

          switch (type) {
            case 'HKQuantityTypeIdentifierActiveEnergyBurned': {
              const v = parseFloat(sum)
              currentWorkout.active_calories = isNaN(v) ? null : v
              break
            }
            case 'HKQuantityTypeIdentifierBasalEnergyBurned': {
              const v = parseFloat(sum)
              currentWorkout.basal_calories = isNaN(v) ? null : v
              break
            }
            case 'HKQuantityTypeIdentifierDistanceWalkingRunning':
            case 'HKQuantityTypeIdentifierDistanceSwimming': {
              const raw = parseFloat(sum)
              currentWorkout.distance_meters = isNaN(raw)
                ? null
                : unit === 'mi'
                  ? raw * 1609.34
                  : unit === 'km'
                    ? raw * 1000
                    : raw // fallback: assume meters
              break
            }
            case 'HKQuantityTypeIdentifierStepCount': {
              const s = parseFloat(sum)
              currentWorkout.step_count = isNaN(s) ? null : Math.round(s)
              break
            }
            case 'HKQuantityTypeIdentifierHeartRate':
              currentWorkout.avg_heart_rate = parseFloat(average) || null
              currentWorkout.min_heart_rate = parseFloat(minimum) || null
              currentWorkout.max_heart_rate = parseFloat(maximum) || null
              break
            case 'HKQuantityTypeIdentifierRunningSpeed': {
              // unit is mi/hr
              const mph = parseFloat(average)
              currentWorkout.avg_speed_mps = isNaN(mph) ? null : mph * 0.44704
              break
            }
            case 'HKQuantityTypeIdentifierRunningPower':
              currentWorkout.avg_power_watts = parseFloat(average) || null
              break
            case 'HKQuantityTypeIdentifierRunningStrideLength':
              currentWorkout.avg_stride_length_m = parseFloat(average) || null
              break
            case 'HKQuantityTypeIdentifierSwimmingStrokeCount': {
              const sc = parseFloat(sum)
              currentWorkout.swim_stroke_count = isNaN(sc) ? null : Math.round(sc)
              break
            }
          }
          return
        }

        if (node.name === 'FileReference') {
          const path = attrs['path'] ?? ''
          if (path.includes('workout-routes')) {
            currentWorkout.gpx_path = path
          }
          return
        }
      }

      // Top-level heart rate Record
      if (node.name === 'Record') {
        if (attrs['type'] === 'HKQuantityTypeIdentifierHeartRate') {
          const startDate = attrs['startDate'] ?? ''
          const value = attrs['value'] ?? ''
          const bpm = Math.round(parseFloat(value))
          if (startDate && !isNaN(bpm)) {
            hrSamples.push({
              sampled_at: safeIso(startDate),
              bpm,
            })
          }
        }
      }
    }

    saxParser.onclosetag = (name) => {
      if (name === 'WorkoutEvent') {
        if (insideWorkoutEvent && currentLap !== null && currentWorkout !== null) {
          currentWorkout.laps.push({
            workout_start: currentWorkout.start_date,
            lap_number: currentWorkout.lapCounter,
            duration_seconds: currentLap.duration_seconds,
            swolf_score: currentLap.swolf_score,
            stroke_style: currentLap.stroke_style,
          })
          currentLap = null
          insideWorkoutEvent = false
        }
        return
      }

      if (name === 'Workout' && currentWorkout !== null) {
        const { laps, lapCounter: _lc, ...rest } = currentWorkout
        workouts.push(rest)
        swimLaps.push(...laps)

        if (workouts.length % 100 === 0) {
          self.postMessage({
            type: 'progress',
            phase: 'parsing_xml',
            count: workouts.length,
          } satisfies WorkerOutEvent)
        }

        currentWorkout = null
        currentLap = null
        insideWorkoutEvent = false
      }
    }

    saxParser.onerror = (err) => {
      // Reset the error so parsing can continue past recoverable errors
      saxParser.error = null as unknown as Error
      saxParser.resume()
      console.warn('[import.worker] SAX parse error (continuing):', err.message)
    }

    // Post initial progress
    self.postMessage({
      type: 'progress',
      phase: 'parsing_xml',
      count: 0,
    } satisfies WorkerOutEvent)

    // Set up the streaming unzipper
    const unzipper = new Unzip()
    unzipper.register(UnzipInflate)

    unzipper.onfile = (zipFile) => {
      if (zipFile.name.endsWith('export.xml')) {
        exportXmlFound = true
        zipFile.ondata = (err, data, final) => {
          if (err) return
          saxParser.write(xmlDecoder.decode(data, { stream: !final }))
          if (final) saxParser.close()
        }
        zipFile.start()
      } else if (zipFile.name.includes('workout-routes/') && zipFile.name.endsWith('.gpx')) {
        const chunks: Uint8Array[] = []
        gpxChunks[zipFile.name] = chunks
        zipFile.ondata = (err, data) => {
          if (err) return
          chunks.push(data)
        }
        zipFile.start()
      }
    }

    // Stream the ZIP file chunk by chunk — never holds the full decompressed content
    await new Promise<void>((resolve, reject) => {
      const reader = file.stream().getReader()
      const pump = (): void => {
        reader.read().then(({ done, value }) => {
          if (done) {
            try {
              unzipper.push(new Uint8Array(0), true)
              resolve()
            } catch (err) {
              reject(err)
            }
            return
          }
          try {
            unzipper.push(value)
          } catch (err) {
            reject(err)
            return
          }
          pump()
        }).catch(reject)
      }
      pump()
    })

    // Verify export.xml was present
    if (!exportXmlFound) {
      self.postMessage({
        type: 'error',
        message: 'export.xml not found in ZIP',
      } satisfies WorkerOutEvent)
      return
    }

    // Build a map from gpx_path (as stored in the workout, e.g. "/workout-routes/route_...gpx")
    // to the workout for route posting
    const workoutByGpxPath = new Map<string, ParsedWorkout>()
    for (const w of workouts) {
      if (w.gpx_path) {
        workoutByGpxPath.set(w.gpx_path, w)
      }
    }

    // Post workouts in batches of 100
    const BATCH_SIZE = 100
    let totalPosted = 0

    for (let i = 0; i < workouts.length; i += BATCH_SIZE) {
      const workoutBatch = workouts.slice(i, i + BATCH_SIZE)
      const lapBatch = swimLaps.filter((lap) =>
        workoutBatch.some((w) => w.start_date === lap.workout_start),
      )
      const hrBatch = hrSamplesForWorkouts(hrSamples, workoutBatch)

      self.postMessage({
        type: 'batch',
        workouts: workoutBatch,
        hrSamples: hrBatch,
        swimLaps: lapBatch,
      } satisfies WorkerOutEvent)

      totalPosted += workoutBatch.length
    }

    // Parse GPX files for workouts that have a gpx_path
    let gpxProgressCount = 0

    for (const [zipKey, chunks] of Object.entries(gpxChunks)) {
      // Match the zip key (e.g. "apple_health_export/workout-routes/route_...gpx")
      // against the workout's gpx_path (e.g. "/workout-routes/route_...gpx")
      const matchingWorkout = Array.from(workoutByGpxPath.entries()).find(
        ([gpxPath]) => zipKey.includes(gpxPath),
      )

      if (!matchingWorkout) continue

      // Concatenate streamed chunks into a single buffer
      const totalLen = chunks.reduce((n, c) => n + c.length, 0)
      const gpxData = new Uint8Array(totalLen)
      let offset = 0
      for (const chunk of chunks) {
        gpxData.set(chunk, offset)
        offset += chunk.length
      }

      const [gpxPath, workout] = matchingWorkout
      const gpxText = new TextDecoder().decode(gpxData)
      const points = parseGpx(gpxText)

      if (points.length > 0) {
        self.postMessage({
          type: 'routes',
          gpxPath,
          workoutStartDate: workout.start_date,
          points,
        } satisfies WorkerOutEvent)
      }

      gpxProgressCount += 1
      if (gpxProgressCount % 10 === 0) {
        self.postMessage({
          type: 'progress',
          phase: 'parsing_gpx',
          count: gpxProgressCount,
        } satisfies WorkerOutEvent)
      }
    }

    // Done
    self.postMessage({
      type: 'done',
      total: totalPosted,
    } satisfies WorkerOutEvent)
  } catch (err) {
    self.postMessage({
      type: 'error',
      message: String(err),
    } satisfies WorkerOutEvent)
  }
}
