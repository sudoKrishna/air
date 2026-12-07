import { randomBytes } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'

const safe = value => value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
export const quote = value => JSON.stringify(safe(value))

const fields = { page: 4096, selector: 4096, element: 200, text: 300, note: 4000 }
export const annotationSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Air note',
  type: 'object',
  required: Object.keys(fields),
  properties: {
    ...Object.fromEntries(Object.entries(fields).map(([key, maxLength]) => [key, { type: 'string', maxLength }])),
    note: { type: 'string', maxLength: fields.note, pattern: '\\S' },
    markup: { type: 'string', maxLength: 6000 }
  }
}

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
  ) && (record.markup === undefined || (typeof record.markup === 'string' && record.markup.length <= 6000))
    && record.note.trim().length > 0
}

export function append(file, input) {
  const record = Object.fromEntries(Object.keys(fields).map(key => [key, input[key]]))
  if (input.markup !== undefined) record.markup = input.markup
  const notes = load(file)
  notes.push(record)
  save(file, notes)
  return { record, count: notes.length }
}

export function changePage(file, page, action) {
  const notes = load(file)
  const positions = notes.flatMap((record, index) => record.page === page ? [index] : [])
  const removed = []
  if (action.type === 'clear') {
    for (const index of positions.reverse()) removed.unshift({ index, record: notes.splice(index, 1)[0] })
  } else if (action.type === 'restore') {
    for (const { index, record } of action.entries) notes.splice(index, 0, record)
  } else {
    const index = positions[action.index]
    const record = notes[index]
    if (!record || record.selector !== action.selector || record.note !== action.previous) {
      return { conflict: true, notes: notes.filter(item => item.page === page) }
    }
    if (action.type === 'delete') removed.push({ index, record: notes.splice(index, 1)[0] })
    else notes[index] = { ...record, note: action.note.trim() }
  }
  save(file, notes)
  return { notes: notes.filter(record => record.page === page), removed }
}

function save(file, notes) {
  const temporaryFile = file + '.' + randomBytes(8).toString('hex') + '.tmp'
  writeFileSync(temporaryFile, JSON.stringify(notes, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
  renameSync(temporaryFile, file)
}
