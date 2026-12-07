import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'

const projectRoot = resolve(process.cwd(), '../..')
const example = resolve(projectRoot, 'examples/portfolio.html')
const override = resolve(projectRoot, '.uimark-portfolio.html')
const motionEntry = resolve(projectRoot, 'examples/portfolio-motion.js')
const require = createRequire(resolve(process.cwd(), 'package.json'))

export function readPortfolio() {
  const connected = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_UIMARK_ORIGIN !== ''
  const html = readFileSync(!connected && existsSync(override) ? override : example, 'utf8')
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]
  const description = html.match(/<meta name="description" content="([^"]*)">/i)?.[1]
  const css = html.match(/<style>([\s\S]*?)<\/style>/i)?.[1]
  const body = html.match(/<body>([\s\S]*?)<\/body>/i)?.[1]
  if (!title || !css || !body) throw new Error('The portfolio template is missing its title, styles, or body.')
  const scripts = Array.from(body.matchAll(/<script>([\s\S]*?)<\/script>/gi), match => match[1])
  const content = body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace('<!-- picker -->', '')
  return { title, description, css, scripts, content }
}

export function readPortfolioRuntime() {
  const motionPackage = require.resolve('framer-motion/package.json')
  const motionLibrary = resolve(dirname(motionPackage), 'dist/dom-mini.js')
  return [
    ...readPortfolio().scripts,
    readFileSync(motionLibrary, 'utf8'),
    readFileSync(motionEntry, 'utf8'),
  ].join('\n;\n')
}
