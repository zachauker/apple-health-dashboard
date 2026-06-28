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
    const { start, end } = periodToDateRange('week', now)
    expect(new Date(start).toISOString().slice(0, 10)).toBe('2026-06-21')
    expect(end).toBe('2026-06-28T23:59:59.999Z')
  })

  it('returns first to last of current month for "month"', () => {
    const now = new Date('2026-06-28T12:00:00Z')
    const { start, end } = periodToDateRange('month', now)
    expect(start).toBe('2026-06-01T00:00:00.000Z')
    expect(end).toBe('2026-06-30T23:59:59.999Z')
  })
})

describe('periodLabel', () => {
  it('returns "This Week" for week', () => {
    expect(periodLabel('week')).toBe('This Week')
  })
  it('returns "This Month" for month', () => {
    expect(periodLabel('month')).toBe('This Month')
  })
  it('returns year string for year periods', () => {
    expect(periodLabel('2025')).toBe('2025')
  })
})
