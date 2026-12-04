import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, renameSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deepseekConfigured, generateEdits } from './deepseek.js'
import { append, load, quote, valid } from './feedback.js'
import { pickerTag } from './project.js'

const picker = () => readFileSync(new URL('./browser/picker.js', import.meta.url), 'utf8')
const demoFile = fileURLToPath(new URL('../examples/demo.html', import.meta.url))
const demo = path => readFileSync(existsSync(path) ? path : demoFile, 'utf8')

export function serve({ file, port, source, app }) {
  const demoPath = resolve('.uimark-demo.html')
  const target = source ? realpathSync(source) : demoPath
  if (source && (!['.html', '.css', '.jsx', '.tsx', '.vue', '.svelte'].includes(extname(target)) || !statSync(target).isFile())) {
    throw new Error('Choose an HTML, CSS, JSX, TSX, Vue, or Svelte source file.')
  }
  const isDemo = !source
  const readTarget = () => isDemo ? demo(demoPath) : readFileSync(target, 'utf8')
  const token = randomBytes(24).toString('hex')
  const scriptPath = '/' + token + '/picker.js'
  const dashboardPath = '/' + token + '/dashboard.js'
  const workspacePath = '/' + token + '/workspace'
  const applyPath = '/' + token + '/apply'
  const notesPath = '/' + token + '/notes'
  const scriptTag = '<script src="http://127.0.0.1:' + port + scriptPath + '" defer></script>'
  load(file)
  let applying = false
  const server = createServer(async (req, res) => {
    const send = (status, type, body) => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' })
      res.end(body)
    }
    if (req.headers.host !== '127.0.0.1:' + port && req.headers.host !== 'localhost:' + port) {
      return send(403, 'text/plain', 'Use the loopback address printed by Uimark')
    }
    if (req.method === 'GET' && req.url === '/') {
      return send(200, 'text/html; charset=utf-8', demo(demoPath).replace('<!-- picker -->', scriptTag + '<script src="' + dashboardPath + '" defer></script>'))
    }
    if (req.method === 'GET' && req.url === '/connect.js' && app) {
      if (req.headers.origin !== app.origin) return send(403, 'text/plain', 'Use the configured local app origin')
      res.setHeader('Access-Control-Allow-Origin', app.origin)
      res.setHeader('Vary', 'Origin')
      const scriptUrl = 'http://127.0.0.1:' + port + scriptPath
      return send(200, 'text/javascript; charset=utf-8', `
        const picker = document.createElement('script')
        picker.src = ${JSON.stringify(scriptUrl)}
        document.head.append(picker)
      `)
    }
    if (req.method === 'GET' && req.url === scriptPath) {
      return send(200, 'text/javascript; charset=utf-8', picker())
    }
    if (req.method === 'GET' && req.url === dashboardPath) {
      return send(200, 'text/javascript; charset=utf-8', readFileSync(new URL('./browser/dashboard.js', import.meta.url), 'utf8'))
    }
    const json = (status, value) => send(status, 'application/json; charset=utf-8', JSON.stringify(value))
    const demoPages = ['http://localhost:' + port + '/', 'http://127.0.0.1:' + port + '/']
    const applicable = note => isDemo ? demoPages.includes(note.page) :
      app ? note.page.startsWith(app.origin + '/') : !demoPages.includes(note.page)
    if (req.method === 'GET' && req.url === workspacePath) {
      try {
        const notes = load(file)
        return json(200, { notes, applicableCount: notes.filter(applicable).length, deepseek: deepseekConfigured(), target, app: app?.href })
      } catch {
        return json(500, { error: 'Could not read saved annotations.' })
      }
    }
    if (req.method === 'POST' && req.url === applyPath) {
      if (req.headers.origin !== 'http://' + req.headers.host) {
        return json(403, { error: 'Open the local Uimark dashboard to apply edits.' })
      }
      if (applying) return json(409, { error: 'An edit is already running.' })
      applying = true
      try {
        const notes = load(file).filter(applicable)
        if (!notes.length) return json(400, { error: 'Save feedback on the page you want to edit first.' })
        const original = readTarget()
        if (original.length > 150000) return json(400, { error: 'Choose a source file under 150,000 characters.' })
        const updated = await generateEdits(notes, original)
        if (isDemo && !updated.includes('<!-- picker -->')) throw new Error('The generated edit removed the picker mount.')
        if (readTarget() !== original) {
          return json(409, { error: 'The source changed during generation. Try again with the latest version.' })
        }
        const suffix = randomBytes(8).toString('hex')
        const backup = target + '.uimark-' + suffix + '.bak'
        const temporary = target + '.uimark-' + suffix + '.tmp'
        writeFileSync(backup, original, { flag: 'wx', mode: 0o600 })
        writeFileSync(temporary, updated, { flag: 'wx', mode: isDemo ? 0o600 : statSync(target).mode & 0o777 })
        renameSync(temporary, target)
        return json(200, { target, backup, reload: isDemo })
      } catch (error) {
        return json(502, { error: error.message })
      } finally {
        applying = false
      }
    }
    if (req.url !== notesPath) return send(404, 'text/plain', 'Not found')
    const origin = req.headers.origin
    if (origin && app && ![app.origin, ...demoPages.map(page => new URL(page).origin)].includes(origin)) {
      return send(403, 'text/plain', 'Use the configured local app origin')
    }
    res.setHeader('Access-Control-Allow-Origin', app && origin ? origin : '*')
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    if (req.method === 'OPTIONS') return send(204, 'text/plain', '')
    if (req.method !== 'POST') return send(405, 'text/plain', 'Use POST')

    let body = ''
    try {
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 80000) {
          send(413, 'text/plain', 'Feedback is too large')
          return
        }
      }
      const input = JSON.parse(body)
      if (!input || !valid(input)) return send(400, 'text/plain', 'Invalid feedback')
      const { record, count } = append(file, input)
      console.log('  +' + count + ' ' + quote(record.selector) + '  ' + quote(record.note))
      send(201, 'text/plain', 'Saved')
    } catch (error) {
      if (error instanceof SyntaxError) return send(400, 'text/plain', 'Invalid JSON')
      console.error('Could not save feedback:', error.message)
      send(500, 'text/plain', 'Could not save feedback')
    }
  })
  server.on('error', error => {
    console.error(error.message)
    process.exitCode = 1
  })
  server.listen(port, '127.0.0.1', () => {
    console.log('uimark / listening\n\n  demo  http://127.0.0.1:' + port + '/\n  file  ' + file)
    if (app) console.log('  app   ' + app.href)
    console.log('\nAdd to your local app:\n  ' + (app ? pickerTag(port) : scriptTag) + '\n')
  })
}
