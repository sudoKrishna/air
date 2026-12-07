import { createCliArchive } from '../../../lib/cli-download'

export const dynamic = 'force-dynamic'

export function GET() {
  return new Response(createCliArchive(), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="air-cli.zip"',
      'Cache-Control': 'no-store',
    },
  })
}
