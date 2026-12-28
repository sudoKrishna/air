import { createServer } from 'node:http'
import { loadEnvFile } from 'node:process'
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from '@modelcontextprotocol/node'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import * as z from 'zod/v4'
import { annotationSchema, append, load, valid } from './feedback.js'
import { applyEdits } from './apply.js'
import { readConfig } from './project.js'
import { chat, generateBrief, listProviders, resolveProviderId } from './providers.js'
import { loadSetupKey } from './setup.js'

const version = '0.1.1'

function textResult(value, isError = false) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  return { content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) }
}

function fail(error) {
  return textResult(error.message || String(error), true)
}

function notesMarkdown(notes) {
  if (!notes.length) return '# UI feedback\n\nNo feedback saved.\n'
  const sections = notes.map((item, index) => [
    '## ' + (index + 1) + '. ' + item.element.replace(/[^a-zA-Z0-9_-]/g, ''),
    '- Page: ' + JSON.stringify(item.page),
    '- Selector: ' + JSON.stringify(item.selector),
    ...(item.text ? ['- Element text: ' + JSON.stringify(item.text)] : []),
    '- Feedback: ' + JSON.stringify(item.note)
  ].join('\n'))
  return '# UI feedback\n\n' + sections.join('\n\n') + '\n'
}

export function loadMcpEnv() {
  try {
    loadEnvFile()
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  loadSetupKey()
}

export function createAirServer({ file = '.uimark.json', source } = {}) {
  const config = readConfig()
  const target = source ?? config.source
  const server = new McpServer({ name: 'air', version })

  server.registerTool('list_providers', {
    description: 'List Grok, Claude, ChatGPT, and DeepSeek provider status, default models, and required environment variables.',
    annotations: { readOnlyHint: true }
  }, async () => textResult({ providers: listProviders() }))

  server.registerTool('list_notes', {
    description: 'List saved Air UI annotations from the local note store.',
    annotations: { readOnlyHint: true }
  }, async () => {
    try {
      return textResult({ notes: load(file) })
    } catch (error) {
      return fail(error)
    }
  })

  server.registerTool('export_notes', {
    description: 'Export saved Air UI annotations as Markdown for a coding agent.',
    annotations: { readOnlyHint: true }
  }, async () => {
    try {
      return textResult(notesMarkdown(load(file)))
    } catch (error) {
      return fail(error)
    }
  })

  server.registerTool('add_note', {
    description: 'Save a UI annotation with page, selector, element, text, and note fields.',
    inputSchema: z.object({
      page: z.string().max(4096),
      selector: z.string().max(4096),
      element: z.string().max(200),
      text: z.string().max(300),
      note: z.string().max(4000),
      markup: z.string().max(6000).optional()
    })
  }, async input => {
    try {
      if (!valid(input)) throw new Error('Invalid feedback')
      return textResult(append(file, input))
    } catch (error) {
      return fail(error)
    }
  })

  server.registerTool('generate_brief', {
    description: 'Generate a Markdown implementation brief from saved notes using Grok, Claude, ChatGPT, or DeepSeek.',
    inputSchema: z.object({
      provider: z.enum(['grok', 'claude', 'chatgpt', 'deepseek', 'xai', 'anthropic', 'openai']).optional()
    })
  }, async ({ provider }) => {
    try {
      const notes = load(file)
      return textResult({ brief: await generateBrief(notes, provider && resolveProviderId(provider)) })
    } catch (error) {
      return fail(error)
    }
  })

  server.registerTool('chat', {
    description: 'Send a prompt to Grok, Claude, ChatGPT, or DeepSeek using the configured API key.',
    inputSchema: z.object({
      prompt: z.string().min(1),
      provider: z.enum(['grok', 'claude', 'chatgpt', 'deepseek', 'xai', 'anthropic', 'openai']).optional(),
      system: z.string().optional()
    })
  }, async ({ prompt, provider, system }) => {
    try {
      return textResult(await chat({ provider, prompt, system }))
    } catch (error) {
      return fail(error)
    }
  })

  server.registerTool('apply_edits', {
    description: 'Apply saved UI notes to the configured source file with the selected model. Writes a backup before saving.',
    inputSchema: z.object({
      provider: z.enum(['grok', 'claude', 'chatgpt', 'deepseek', 'xai', 'anthropic', 'openai']).optional(),
      source: z.string().optional()
    })
  }, async ({ provider, source: requested }) => {
    try {
      const notes = load(file)
      if (!notes.length) throw new Error('Save at least one annotation first.')
      const path = requested || target
      if (!path) throw new Error('Pass a source file or run Air with --source.')
      return textResult(await applyEdits({ notes, source: path, provider }))
    } catch (error) {
      return fail(error)
    }
  })

  server.registerResource('notes', 'air://notes', {
    title: 'Air notes',
    mimeType: 'application/json',
    description: 'Saved UI annotations from the local Air note store.'
  }, async uri => ({
    contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(load(file), null, 2) }]
  }))

  server.registerResource('schema', 'air://schema', {
    title: 'Air note schema',
    mimeType: 'application/json'
  }, async uri => ({
    contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(annotationSchema, null, 2) }]
  }))

  server.registerResource('providers', 'air://providers', {
    title: 'Air model providers',
    mimeType: 'application/json'
  }, async uri => ({
    contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify({ providers: listProviders() }, null, 2) }]
  }))

  server.registerPrompt('implement_feedback', {
    description: 'Ask a coding agent to implement the saved Air UI annotations.',
    argsSchema: z.object({
      extra: z.string().optional()
    })
  }, async ({ extra }) => ({
    messages: [{
      role: 'user',
      content: {
        type: 'text',
        text: 'Implement these Air UI annotations. Preserve unrelated content.\n\n' + notesMarkdown(load(file)) + (extra ? '\n' + extra : '')
      }
    }]
  }))

  return server
}

export async function startMcp({ file, source, http = false, port = 4311 } = {}) {
  loadMcpEnv()
  const options = { file, source }
  if (!http) {
    const handle = serveStdio(() => createAirServer(options))
    console.error('Air MCP server listening on stdio')
    const close = async () => {
      await handle.close()
    }
    process.on('SIGINT', () => { void close() })
    process.on('SIGTERM', () => { void close() })
    return handle
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port')
  const handler = createMcpHandler(() => createAirServer(options))
  const nodeHandler = toNodeHandler(handler)
  const validateHost = localhostHostValidation()
  const validateOrigin = localhostOriginValidation()
  const server = createServer((req, res) => {
    if (!validateHost(req, res) || !validateOrigin(req, res)) return
    const url = new URL(req.url, 'http://127.0.0.1')
    if (url.pathname !== '/mcp') {
      res.writeHead(404, { 'Content-Type': 'text/plain' })
      res.end('Not found')
      return
    }
    void nodeHandler(req, res)
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', resolve)
  })
  console.error('Air MCP server listening on http://127.0.0.1:' + port + '/mcp')
  const close = async () => {
    await handler.close()
    await new Promise(resolve => server.close(resolve))
  }
  process.on('SIGINT', () => { void close() })
  process.on('SIGTERM', () => { void close() })
  return { close, port }
}
