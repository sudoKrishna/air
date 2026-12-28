export async function readBody(req, limit = 80000) {
  let body = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    body += chunk
    if (body.length > limit) {
      const error = new Error('Request is too large')
      error.status = 413
      throw error
    }
  }
  return body
}

export function parseJsonBody(body) {
  if (!body.trim()) return {}
  try {
    return JSON.parse(body)
  } catch {
    const error = new Error('Invalid JSON')
    error.status = 400
    throw error
  }
}
