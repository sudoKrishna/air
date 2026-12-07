import PortfolioContent from '../../components/portfolio-content'
import { readPortfolio } from '../../lib/portfolio'

export const dynamic = 'force-dynamic'

export function generateMetadata() {
  const { title, description } = readPortfolio()
  return { title, description }
}

export default function PortfolioPage() {
  const { content, css } = readPortfolio()
  return <><style>{css}</style><PortfolioContent html={content} /></>
}
