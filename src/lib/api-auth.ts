import { NextRequest, NextResponse } from 'next/server'

/**
 * API key authentication for public /api/v1/* routes.
 *
 * Clients pass their API key via:
 *   - Header: X-API-Key: tm_<key>
 *   - Or query param: ?api_key=tm_<key>
 *
 * For demo purposes, the valid key is "tm_demo_key_2025".
 * In production, store keys in the database and validate against them.
 */
const DEMO_API_KEY = 'tm_demo_key_2025'

export function getApiKey(req: NextRequest): string | null {
  const headerKey = req.headers.get('x-api-key')
  if (headerKey) return headerKey
  const url = new URL(req.url)
  const queryKey = url.searchParams.get('api_key')
  if (queryKey) return queryKey
  return null
}

export function authenticate(req: NextRequest): { ok: true } | { ok: false; response: NextResponse } {
  const key = getApiKey(req)
  if (!key) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: 'Authentication required',
          message: 'Provide an API key via the X-API-Key header or ?api_key= query parameter.',
          hint: 'For demo purposes, use: tm_demo_key_2025',
          docs: '/api/v1/docs',
        },
        { status: 401 }
      ),
    }
  }
  if (key !== DEMO_API_KEY) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Invalid API key', hint: 'Demo key: tm_demo_key_2025' },
        { status: 403 }
      ),
    }
  }
  return { ok: true }
}

export const DEMO_KEY = DEMO_API_KEY
