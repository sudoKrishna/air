export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })
}

export function mockFetch(handler) {
  const calls = []
  const original = globalThis.fetch
  globalThis.fetch = async (url, options = {}) => {
    const href = String(url)
    if (href.startsWith('http://127.0.0.1') || href.startsWith('http://localhost')) {
      return original(url, options)
    }
    const call = { url: href, options, body: options.body ? JSON.parse(options.body) : undefined }
    calls.push(call)
    return handler(call)
  }
  return {
    calls,
    restore() { globalThis.fetch = original }
  }
}

export function withEnv(values, fn) {
  const previous = {}
  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  return Promise.resolve().then(fn).finally(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
}

export const sampleNote = {
  page: 'http://127.0.0.1:3000/portfolio',
  selector: '#work',
  element: 'section',
  text: 'Work',
  note: 'Add more spacing between items.'
}
