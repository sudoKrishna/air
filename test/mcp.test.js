import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { createAirServer } from '../src/mcp.js'
import { sampleNote } from './helpers.js'

function writeNotes(notes = [sampleNote]) {
  const dir = mkdtempSync(join(tmpdir(), 'air-mcp-'))
  const file = join(dir, 'notes.json')
  writeFileSync(file, JSON.stringify(notes, null, 2) + '\n')
  return file
}

async function rpc(child, message) {
  child.stdin.write(JSON.stringify(message) + '\n')
  const line = await new Promise((resolve, reject) => {
    const onData = chunk => {
      buffer += chunk
      const index = buffer.indexOf('\n')
      if (index === -1) return
      child.stdout.off('data', onData)
      resolve(buffer.slice(0, index))
    }
    let buffer = ''
    child.stdout.on('data', onData)
    child.once('error', reject)
    setTimeout(() => reject(new Error('Timed out waiting for MCP response')), 8000)
  })
  return JSON.parse(line)
}

describe('MCP server factory', () => {
  test('creates a named Air server', async () => {
    const file = writeNotes()
    const server = createAirServer({ file })
    assert.equal(typeof server.connect, 'function')
  })
})

describe('MCP stdio', () => {
  test('initializes over stdio and lists tools', async () => {
    const file = writeNotes()
    const child = spawn(process.execPath, ['cli.js', 'mcp', '--file', file], {
      cwd: process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        AIR_PROVIDER: '',
        XAI_API_KEY: '',
        GROK_API_KEY: '',
        ANTHROPIC_API_KEY: '',
        OPENAI_API_KEY: '',
        DEEPSEEK_API_KEY: ''
      }
    })
    try {
      const initialized = await rpc(child, {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-11-25',
          capabilities: {},
          clientInfo: { name: 'air-test', version: '1.0.0' }
        }
      })
      assert.equal(initialized.id, 1)
      assert.equal(initialized.result.serverInfo.name, 'air')
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n')
      const tools = await rpc(child, { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })
      const names = tools.result.tools.map(tool => tool.name).sort()
      assert.deepEqual(names, ['add_note', 'apply_edits', 'chat', 'export_notes', 'generate_brief', 'list_notes', 'list_providers'])
      const notes = await rpc(child, {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'list_notes', arguments: {} }
      })
      assert.match(notes.result.content[0].text, /Add more spacing/)
      const providers = await rpc(child, {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'list_providers', arguments: {} }
      })
      assert.match(providers.result.content[0].text, /"id": "grok"/)
      const missing = await rpc(child, {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'chat', arguments: { provider: 'claude', prompt: 'Hello' } }
      })
      assert.equal(missing.result.isError, true)
      assert.match(missing.result.content[0].text, /ANTHROPIC_API_KEY/)
      const resources = await rpc(child, { jsonrpc: '2.0', id: 6, method: 'resources/list', params: {} })
      assert.deepEqual(resources.result.resources.map(resource => resource.uri).sort(), ['air://notes', 'air://providers', 'air://schema'])
    } finally {
      child.kill()
    }
  })
})

describe('MCP Streamable HTTP', () => {
  test('lists tools over the local HTTP endpoint', async () => {
    const file = writeNotes()
    const child = spawn(process.execPath, ['cli.js', 'mcp', '--http', '--port', '4319', '--file', file], {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe']
    })
    try {
      await new Promise((resolve, reject) => {
        const onData = chunk => {
          if (String(chunk).includes('listening')) {
            child.stderr.off('data', onData)
            resolve()
          }
        }
        child.stderr.on('data', onData)
        child.once('exit', code => reject(new Error('MCP HTTP server exited: ' + code)))
        setTimeout(() => reject(new Error('Timed out starting MCP HTTP server')), 8000)
      })
      const response = await fetch('http://127.0.0.1:4319/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-11-25',
            capabilities: {},
            clientInfo: { name: 'air-http-test', version: '1.0.0' }
          }
        })
      })
      const payload = await response.text()
      assert.equal(response.status, 200)
      assert.match(payload, /"name":"air"/)
    } finally {
      child.kill()
    }
  })
})
