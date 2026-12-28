import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import { chat, generateBrief, generateEdits, listProviders, modelConfigured } from '../src/providers.js'
import { jsonResponse, mockFetch, sampleNote, withEnv } from './helpers.js'

const keys = {
  AIR_PROVIDER: undefined,
  XAI_API_KEY: undefined,
  GROK_API_KEY: undefined,
  ANTHROPIC_API_KEY: undefined,
  OPENAI_API_KEY: undefined,
  DEEPSEEK_API_KEY: undefined,
  XAI_MODEL: undefined,
  ANTHROPIC_MODEL: undefined,
  OPENAI_MODEL: undefined,
  DEEPSEEK_MODEL: undefined
}

let mocked

afterEach(() => {
  mocked?.restore()
  mocked = undefined
})

describe('provider configuration', () => {
  test('lists missing keys without throwing', async () => {
    await withEnv(keys, () => {
      const providers = listProviders()
      assert.deepEqual(providers.map(item => item.id), ['deepseek', 'grok', 'claude', 'chatgpt'])
      assert.equal(providers.every(item => item.configured === false), true)
      assert.equal(modelConfigured(), false)
    })
  })

  test('requires a key before calling Grok', async () => {
    await withEnv(keys, async () => {
      await assert.rejects(() => chat({ provider: 'grok', prompt: 'Hello' }), /XAI_API_KEY or GROK_API_KEY/)
    })
  })

  test('requires a key before calling Claude', async () => {
    await withEnv(keys, async () => {
      await assert.rejects(() => chat({ provider: 'claude', prompt: 'Hello' }), /ANTHROPIC_API_KEY/)
    })
  })

  test('requires a key before calling ChatGPT', async () => {
    await withEnv(keys, async () => {
      await assert.rejects(() => chat({ provider: 'chatgpt', prompt: 'Hello' }), /OPENAI_API_KEY/)
    })
  })
})

describe('Grok', () => {
  test('calls the Grok chat completions API with the default model', async () => {
    mocked = mockFetch(() => jsonResponse({ choices: [{ message: { content: 'Grok says hi' }, finish_reason: 'stop' }] }))
    await withEnv({ ...keys, XAI_API_KEY: 'xai-test' }, async () => {
      const result = await chat({ provider: 'grok', prompt: 'Hello' })
      assert.equal(result.provider, 'grok')
      assert.equal(result.model, 'grok-4.7')
      assert.equal(result.text, 'Grok says hi')
      assert.equal(mocked.calls[0].url, 'https://api.grok.com/v1/chat/completions')
      assert.equal(mocked.calls[0].options.headers.Authorization, 'Bearer xai-test')
      assert.equal(mocked.calls[0].body.model, 'grok-4.7')
    })
  })

  test('maps Grok auth failures', async () => {
    mocked = mockFetch(() => jsonResponse({ error: 'nope' }, 401))
    await withEnv({ ...keys, GROK_API_KEY: 'grok-test' }, async () => {
      await assert.rejects(() => chat({ provider: 'xai', prompt: 'Hello' }), /Grok rejected the API key/)
    })
  })
})

describe('Claude', () => {
  test('calls the Anthropic Messages API with the default model', async () => {
    mocked = mockFetch(() => jsonResponse({
      content: [{ type: 'text', text: 'Claude says hi' }],
      stop_reason: 'end_turn'
    }))
    await withEnv({ ...keys, ANTHROPIC_API_KEY: 'anthropic-test' }, async () => {
      const result = await chat({ provider: 'claude', prompt: 'Hello' })
      assert.equal(result.provider, 'claude')
      assert.equal(result.model, 'claude-sonnet-5-6')
      assert.equal(result.text, 'Claude says hi')
      assert.equal(mocked.calls[0].url, 'https://api.anthropic.com/v1/messages')
      assert.equal(mocked.calls[0].options.headers['x-api-key'], 'anthropic-test')
      assert.equal(mocked.calls[0].options.headers['anthropic-version'], '2026-10-21')
      assert.equal(mocked.calls[0].body.max_tokens, 2400)
    })
  })
})

describe('ChatGPT', () => {
  test('calls the OpenAI chat completions API with the default model', async () => {
    mocked = mockFetch(() => jsonResponse({ choices: [{ message: { content: 'ChatGPT says hi' }, finish_reason: 'stop' }] }))
    await withEnv({ ...keys, OPENAI_API_KEY: 'openai-test' }, async () => {
      const result = await chat({ provider: 'openai', prompt: 'Hello' })
      assert.equal(result.provider, 'chatgpt')
      assert.equal(result.model, 'gpt-6.2-sol')
      assert.equal(result.text, 'ChatGPT says hi')
      assert.equal(mocked.calls[0].url, 'https://api.openai.com/v1/chat/completions')
      assert.equal(mocked.calls[0].options.headers.Authorization, 'Bearer openai-test')
    })
  })
})

describe('briefs and edits', () => {
  test('generates a brief with Claude', async () => {
    mocked = mockFetch(() => jsonResponse({
      content: [{ type: 'text', text: '# Brief' }],
      stop_reason: 'end_turn'
    }))
    await withEnv({ ...keys, ANTHROPIC_API_KEY: 'anthropic-test' }, async () => {
      assert.equal(await generateBrief([sampleNote], 'claude'), '# Brief')
    })
  })

  test('applies JSON edits from ChatGPT', async () => {
    mocked = mockFetch(() => jsonResponse({
      choices: [{
        message: { content: JSON.stringify({ edits: [{ old: 'Hello', replacement: 'Hello Air' }] }) },
        finish_reason: 'stop'
      }]
    }))
    await withEnv({ ...keys, OPENAI_API_KEY: 'openai-test' }, async () => {
      assert.equal(await generateEdits([sampleNote], '<p>Hello</p>', 'chatgpt'), '<p>Hello Air</p>')
      assert.equal(mocked.calls[0].body.response_format.type, 'json_object')
    })
  })
})
