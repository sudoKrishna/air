import { load } from './feedback.js'
import { parseJsonBody, readBody } from './http.js'
import { chat, generateBrief, listProviders, resolveProviderId } from './providers.js'

export async function handleApi(req, res, { file }) {
  const json = (status, value) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(value))
  }
  const url = new URL(req.url, 'http://127.0.0.1')
  if (req.method === 'GET' && url.pathname === '/api/providers') {
    return json(200, { providers: listProviders() })
  }
  if (req.method !== 'POST' || !['/api/chat', '/api/brief'].includes(url.pathname)) {
    return json(404, { error: 'Not found' })
  }
  try {
    const input = parseJsonBody(await readBody(req))
    const provider = input.provider === undefined ? undefined : resolveProviderId(input.provider)
    if (url.pathname === '/api/brief') {
      const notes = Array.isArray(input.notes) ? input.notes : load(file)
      return json(200, { brief: await generateBrief(notes, provider) })
    }
    const result = await chat({ provider, prompt: input.prompt, system: input.system })
    return json(200, result)
  } catch (error) {
    return json(error.status || 400, { error: error.message })
  }
}
