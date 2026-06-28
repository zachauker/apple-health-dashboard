import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: vi.fn(() => ({
    from: vi.fn(() => ({
      upsert: vi.fn().mockResolvedValue({ error: null, count: 1 }),
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: [], error: null }),
    })),
  })),
}))

describe('POST /api/import/batch auth', () => {
  beforeEach(() => { vi.resetModules() })

  it('rejects missing API key with 401', async () => {
    process.env.IMPORT_API_KEY = 'test-key'
    const { POST } = await import('@/app/api/import/batch/route')
    const req = new Request('http://localhost/api/import/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workouts: [], hrSamples: [], swimLaps: [] }),
    })
    const res = await POST(req as any)
    expect(res.status).toBe(401)
  })

  it('rejects wrong API key with 401', async () => {
    process.env.IMPORT_API_KEY = 'test-key'
    const { POST } = await import('@/app/api/import/batch/route')
    const req = new Request('http://localhost/api/import/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer wrong' },
      body: JSON.stringify({ workouts: [], hrSamples: [], swimLaps: [] }),
    })
    const res = await POST(req as any)
    expect(res.status).toBe(401)
  })
})
