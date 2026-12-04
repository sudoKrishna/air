#!/usr/bin/env node
import { loadEnvFile } from 'node:process'
import { parseArgs } from 'node:util'
import { generateBrief } from './src/deepseek.js'
import { load, quote } from './src/feedback.js'
import { appUrl, init, readConfig } from './src/project.js'
import { serve } from './src/server.js'

const usage = `uimark — browser feedback for coding agents

  uimark init --app http://localhost:5173 [--port 4310] [--source path]
  uimark serve [--port 4310] [--file .uimark.json] [--source path]
  uimark list [--file .uimark.json]
  uimark export [--file .uimark.json]
  uimark brief [--file .uimark.json]

Run init to connect a local app, or serve to open the bundled playground.
Click UIMARK and select an element or drag across text to leave feedback.
`
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { help: { type: 'boolean', short: 'h' }, port: { type: 'string' }, file: { type: 'string' }, source: { type: 'string' }, app: { type: 'string' } }
  })
  const [command] = positionals
  if (values.help || !command) return console.log(usage)
  if (positionals.length !== 1) throw new Error('Expected one command')
  const file = values.file ?? '.uimark.json'
  try {
    loadEnvFile()
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (command === 'serve' || command === 'init') {
    const config = readConfig()
    const port = Number(values.port ?? config.port ?? 4310)
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port')
    const source = values.source ?? config.source
    if (command === 'init') return init(values.app, port, source)
    const app = config.app ? appUrl(config.app) : undefined
    return serve({ file, port, source, app })
  }
  if (!['list', 'export', 'brief'].includes(command)) throw new Error('Unknown command: ' + quote(command))
  const notes = load(file)
  if (command === 'brief') {
    console.log((await generateBrief(notes)).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, ''))
    return
  }
  if (command === 'list') {
    if (!notes.length) console.log('No feedback saved.')
    notes.forEach((item, index) => console.log('#' + (index + 1) + ' ' + quote(item.selector) + '  ' + quote(item.note)))
    return
  }
  console.log('# UI feedback')
  notes.forEach((item, index) => {
    console.log('\n## ' + (index + 1) + '. ' + item.element.replace(/[^a-zA-Z0-9_-]/g, ''))
    console.log('- Page: ' + quote(item.page))
    console.log('- Selector: ' + quote(item.selector))
    if (item.text) console.log('- Element text: ' + quote(item.text))
    console.log('- Feedback: ' + JSON.stringify(item.note))
  })
}

try {
  await main()
} catch (error) {
  console.error('uimark: ' + error.message)
  process.exitCode = 1
}
