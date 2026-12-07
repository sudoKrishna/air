import { readPortfolioRuntime } from '../../lib/portfolio'

export const dynamic = 'force-dynamic'

export function GET() {
  return new Response(readPortfolioRuntime(), {
    headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}
