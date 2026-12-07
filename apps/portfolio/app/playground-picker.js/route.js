import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const dynamic = 'force-static'

export function GET() {
  const picker = readFileSync(resolve(process.cwd(), '../../src/browser/picker.js'), 'utf8')
  return new Response(picker, {
    headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
  })
}
