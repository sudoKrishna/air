import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, test } from 'node:test'
import { handleApi } from '../src/api.js'
import { jsonResponse, mockFetch, sampleNote, withEnv } from './helpers.js'

const keys = {
  AIR_PROVIDER: undefined,
  XAI_API_KEY: undefined,
  GROK_API_KEY: undefined,
  ANTHROPIC_API_KEY: undefined,
  OPENAI_API_KEY: undefined,
  DEEPSEEK_API_KEY: undefined
}

let mocked
let server

afterEach(async () => {
  mocked?.restore()
  mocked = undefined
  if (server) await new Promise(resolve => server.close(resolve))
  server = undefined
})

async function listen(file) {
  server = createServer((req, res) => handleApi(req, res, { file }))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return 'http://127.0.0.1:' + port
}

describe('local model API', () => {
  test('lists providers', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'air-api-'))
    const file = join(dir, 'notes.json')
    writeFileSync(file, '[]\n')
    const origin = await listen(file)
    await withEnv(keys, async () => {
      const response = await fetch(origin + '/api/providers')
      const data = await response.json()
      assert.equal(response.status, 200)
      assert.equal(data.providers.length, 4)
    })
  })

  test('chats with Grok through the local API', async () => {
    mocked = mockFetch(() => jsonResponse({ choices: [{ message: { content: 'API Grok' }, finish_reason: 'stop' }] }))
    const dir = mkdtempSync(join(tmpdir(), 'air-api-'))
    const file = join(dir, 'notes.json')
    writeFileSync(file, JSON.stringify([sampleNote]))
    const origin = await listen(file)
    await withEnv({ ...keys, XAI_API_KEY: 'xai-test' }, async () => {
      const response = await fetch(origin + '/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'grok', prompt: 'Summarize the notes' })
      })
      const data = await response.json()
      assert.equal(response.status, 200)
      assert.equal(data.text, 'API Grok')
    })
  })

  test('returns a missing-key error for Claude briefs', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'air-api-'))
    const file = join(dir, 'notes.json')
    writeFileSync(file, JSON.stringify([sampleNote]))
    const origin = await listen(file)
    await withEnv(keys, async () => {
      const response = await fetch(origin + '/api/brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'claude' })
      })
      const data = await response.json()
      assert.equal(response.status, 400)
      assert.match(data.error, /ANTHROPIC_API_KEY/)
    })
  })
})
