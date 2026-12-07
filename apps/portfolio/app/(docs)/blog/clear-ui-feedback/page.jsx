import DocsPage from '../../../../components/docs-page'
import { article } from '../../../../lib/docs'

export const metadata = { title: article.title + ' — Air', description: article.description }

export default function FeedbackArticle() {
  return <DocsPage page={article} active="/blog" />
}
