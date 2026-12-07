import DocsPage from '../../components/docs-page'
import { overview } from '../../lib/docs'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Air — Visual feedback for developers', description: overview.description }

export default function Overview() {
  return <DocsPage page={overview} active="/" isOverview />
}
