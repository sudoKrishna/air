import { notFound } from 'next/navigation'
import DocsPage from '../../../components/docs-page'
import { pages } from '../../../lib/docs'

export function generateStaticParams() {
  return Object.keys(pages).map(slug => ({ slug }))
}

export async function generateMetadata({ params }) {
  const { slug } = await params
  if (!Object.hasOwn(pages, slug)) return {}
  return { title: pages[slug].title + ' — Air', description: pages[slug].description }
}

export default async function DocumentationPage({ params }) {
  const { slug } = await params
  if (!Object.hasOwn(pages, slug)) notFound()
  return <DocsPage page={pages[slug]} active={'/' + slug} />
}
