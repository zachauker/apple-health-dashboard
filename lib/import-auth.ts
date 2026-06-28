import { NextRequest } from 'next/server'

export function isAuthorized(req: NextRequest): boolean {
  const apiKey = process.env.IMPORT_API_KEY
  if (!apiKey) return false
  return req.headers.get('authorization') === `Bearer ${apiKey}`
}
