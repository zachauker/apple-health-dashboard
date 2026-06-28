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
  it('converts ~4.47 mps (6 min/mile) correctly', () => {
    expect(mpsToMinPerMile(1609.34 / 360)).toBeCloseTo(6, 1)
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
  it('formats over 1 hour with hours', () => {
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
  it('handles types without prefix', () => {
    expect(workoutTypeLabel('Unknown')).toBe('Unknown')
  })
})
