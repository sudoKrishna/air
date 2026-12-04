import { randomBytes } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'

const safe = value => value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
export const quote = value => JSON.stringify(safe(value))

const fields = { page: 4096, selector: 4096, element: 200, text: 300, note: 4000 }
export function load(file) {
  try {
    const records = JSON.parse(readFileSync(file, 'utf8'))
    if (!Array.isArray(records) || !records.every(record => record && valid(record))) {
      throw new Error('Invalid feedback file')
    }
    return records
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

export function valid(record) {
  return Object.entries(fields).every(([key, limit]) =>
    typeof record[key] === 'string' && record[key].length <= limit
  ) && record.note.trim().length > 0
}

export function append(file, input) {
  const record = Object.fromEntries(Object.keys(fields).map(key => [key, input[key]]))
  const notes = load(file)
  notes.push(record)
  const temporaryFile = file + '.' + randomBytes(8).toString('hex') + '.tmp'
  writeFileSync(temporaryFile, JSON.stringify(notes, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
  renameSync(temporaryFile, file)
  return { record, count: notes.length }
}
