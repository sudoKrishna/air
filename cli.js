#!/usr/bin/env node
import { loadEnvFile } from 'node:process'
import { parseArgs } from 'node:util'
import { load, quote } from './src/feedback.js'
import { appUrl, init, readConfig } from './src/project.js'
import { chat, generateBrief, listProviders, resolveProviderId } from './src/providers.js'
import { serve } from './src/server.js'
import { loadSetupKey, setup } from './src/setup.js'

const usage = `uimark — browser feedback for coding agents

  uimark setup [--app http://localhost:5173] [--port 4310] [--source path]
  uimark init --app http://localhost:5173 [--port 4310] [--source path]
  uimark serve [--app http://localhost:5173] [--port 4310] [--file .uimark.json] [--source path]
  uimark list [--file .uimark.json]
  uimark export [--file .uimark.json]
  uimark brief [--file .uimark.json] [--provider grok|claude|chatgpt|deepseek]
  uimark chat [--provider grok|claude|chatgpt|deepseek] <prompt>
  uimark providers
  uimark mcp [--file .uimark.json] [--source path]
  uimark mcp --http [--port 4311] [--file .uimark.json] [--source path]

Run setup for optional DeepSeek configuration, or serve to open the bundled portfolio.
Click UIMARK, then click an element to leave feedback.
`
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' }, port: { type: 'string' }, file: { type: 'string' },
      source: { type: 'string' }, app: { type: 'string' }, provider: { type: 'string' },
      http: { type: 'boolean' }
    }
  })
  const [requestedCommand, ...rest] = positionals
  const command = requestedCommand === 'install' ? 'setup' : requestedCommand
  if (values.help || !command) return console.log(usage)
  if (command !== 'chat' && positionals.length !== 1) throw new Error('Expected one command')
  const file = values.file ?? '.uimark.json'
  const provider = values.provider ? resolveProviderId(values.provider) : undefined
  try {
    loadEnvFile()
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  loadSetupKey()
  if (['serve', 'init', 'setup'].includes(command)) {
    const config = readConfig()
    const port = Number(values.port ?? config.port ?? 4310)
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port')
    const source = values.source ?? config.source
    if (command === 'setup') return setup({ app: values.app, port, source })
    if (command === 'init') return init(values.app, port, source)
    const app = values.app ?? config.app
    const connected = app ? appUrl(app) : undefined
    return serve({ file, port, source, app: connected })
  }
  if (command === 'providers') {
    for (const item of listProviders()) {
      console.log(item.id + '  ' + (item.configured ? 'ready' : 'missing ' + item.keyNames.join('/')) + '  ' + item.model)
    }
    return
  }
  if (command === 'chat') {
    const prompt = rest.join(' ').trim()
    if (!prompt) throw new Error('Pass a prompt after uimark chat')
    const result = await chat({ provider, prompt })
    console.log(result.text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, ''))
    return
  }
  if (command === 'mcp') {
    const config = readConfig()
    const source = values.source ?? config.source
    const port = Number(values.port ?? 4311)
    const { startMcp } = await import('./src/mcp.js')
    return startMcp({ file, source, http: Boolean(values.http), port })
  }
  if (!['list', 'export', 'brief'].includes(command)) throw new Error('Unknown command: ' + quote(command))
  const notes = load(file)
  if (command === 'brief') {
    console.log((await generateBrief(notes, provider)).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, ''))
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
