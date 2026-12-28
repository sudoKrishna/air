import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { generateEdits } from './providers.js'

const allowed = ['.html', '.css', '.jsx', '.tsx', '.vue', '.svelte']

export function resolveSource(source) {
  const target = realpathSync(resolve(source))
  if (!allowed.includes(extname(target)) || !statSync(target).isFile()) {
    throw new Error('Choose an HTML, CSS, JSX, TSX, Vue, or Svelte source file.')
  }
  return target
}

export async function applyEdits({ notes, source, provider }) {
  const target = resolveSource(source)
  const original = readFileSync(target, 'utf8')
  if (original.length > 150000) throw new Error('Choose a source file under 150,000 characters.')
  const updated = await generateEdits(notes, original, provider)
  if (readFileSync(target, 'utf8') !== original) {
    throw new Error('The source changed during generation. Try again with the latest version.')
  }
  const suffix = randomBytes(8).toString('hex')
  const backup = target + '.uimark-' + suffix + '.bak'
  const temporary = target + '.uimark-' + suffix + '.tmp'
  writeFileSync(backup, original, { flag: 'wx', mode: 0o600 })
  writeFileSync(temporary, updated, { flag: 'wx', mode: statSync(target).mode & 0o777 })
  renameSync(temporary, target)
  return { target, backup }
}

export function sourceExists(source) {
  return Boolean(source && existsSync(source))
}
