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
