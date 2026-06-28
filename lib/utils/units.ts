export function metersToMiles(meters: number): number {
  return meters * 0.000621371
}

export function mpsToMinPerMile(mps: number): number {
  if (mps <= 0) return 0
  const secondsPerMile = 1609.34 / mps
  return secondsPerMile / 60
}

export function formatPace(minPerMile: number): string {
  let mins = Math.floor(minPerMile)
  let secs = Math.round((minPerMile - mins) * 60)
  if (secs === 60) { mins++; secs = 0 }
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
