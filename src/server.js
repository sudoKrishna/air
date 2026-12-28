import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, renameSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleApi } from './api.js'
import { append, changePage, load, quote, valid } from './feedback.js'
import { appUrl, pickerTag } from './project.js'
import { generateEdits, modelConfigured } from './providers.js'

const picker = () => readFileSync(new URL('./browser/picker.js', import.meta.url), 'utf8')
const demoFile = fileURLToPath(new URL('../examples/demo.html', import.meta.url))
const portfolioFile = fileURLToPath(new URL('../examples/portfolio.html', import.meta.url))
const readPage = (path, fallback) => readFileSync(existsSync(path) ? path : fallback, 'utf8')

export function serve({ file, port, source, app }) {
  const demoPath = resolve('.uimark-demo.html')
  const portfolioPath = resolve('.uimark-portfolio.html')
  const target = source ? realpathSync(source) : demoPath
  if (source && (!['.html', '.css', '.jsx', '.tsx', '.vue', '.svelte'].includes(extname(target)) || !statSync(target).isFile())) {
    throw new Error('Choose an HTML, CSS, JSX, TSX, Vue, or Svelte source file.')
  }
  const isDemo = !source
  const readTarget = () => isDemo ? readPage(demoPath, demoFile) : readFileSync(target, 'utf8')
  const token = randomBytes(24).toString('hex')
  const scriptPath = '/' + token + '/picker.js'
  const dashboardPath = '/' + token + '/dashboard.js'
  const workspacePath = '/' + token + '/workspace'
  const applyPath = '/' + token + '/apply'
  const notesPath = '/' + token + '/notes'
  const scriptTag = '<script src="http://127.0.0.1:' + port + scriptPath + '" defer></script>'
  load(file)
  let applying = false
  const undoActions = new Map()
  const pendingEdits = new Map()
  const server = createServer(async (req, res) => {
    const send = (status, type, body) => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' })
      res.end(body)
    }
    if (req.headers.host !== '127.0.0.1:' + port && req.headers.host !== 'localhost:' + port) {
      return send(403, 'text/plain', 'Use the loopback address printed by Uimark')
    }
    if (req.method === 'GET' && req.url === '/') {
      const portfolio = readPage(portfolioPath, portfolioFile)
      const portfolioPicker = scriptTag.replace('<script ', '<script data-uimark-page="/portfolio" ')
      return send(200, 'text/html; charset=utf-8', portfolio.replace('<!-- picker -->', portfolioPicker))
    }
    if (req.method === 'GET' && req.url === '/portfolio') {
      res.setHeader('Location', '/')
      return send(308, 'text/plain', 'Portfolio moved to /')
    }
    if (req.method === 'GET' && req.url === '/dashboard') {
      return send(200, 'text/html; charset=utf-8', readPage(demoPath, demoFile).replace('<!-- picker -->', scriptTag + '<script src="' + dashboardPath + '" defer></script>'))
    }
    if (req.method === 'GET' && req.url === '/portfolio/framer-motion.js') {
      const bundled = new URL('../vendor/framer-motion.js', import.meta.url)
      const motion = existsSync(bundled) ? bundled
        : new URL('./dist/dom-mini.js', import.meta.resolve('framer-motion/package.json'))
      return send(200, 'text/javascript; charset=utf-8', readFileSync(motion))
    }
    if (req.method === 'GET' && req.url === '/portfolio/motion.js') {
      const motion = new URL('../examples/portfolio-motion.js', import.meta.url)
      return send(200, 'text/javascript; charset=utf-8', readFileSync(motion))
    }
    if (req.url === '/api/providers' || req.url?.startsWith('/api/')) {
      return handleApi(req, res, { file })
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
    const localOrigins = ['http://localhost:' + port, 'http://127.0.0.1:' + port]
    const demoPages = localOrigins.flatMap(origin => [origin + '/', origin + '/dashboard'])
    const portfolioPages = localOrigins.map(origin => origin + '/portfolio')
    const appScope = app && app.origin + app.pathname.replace(/\/+$/, '')
    const applicable = note => isDemo ? demoPages.includes(note.page) :
      appScope ? note.page === appScope || note.page.startsWith(appScope + '/') :
        !demoPages.includes(note.page) && !portfolioPages.includes(note.page)
    const canApplyPage = page => portfolioPages.includes(page) || applicable({ page })
    if (req.method === 'GET' && req.url === workspacePath) {
      try {
        const notes = load(file)
        return json(200, { notes, applicableCount: notes.filter(applicable).length, deepseek: modelConfigured(), model: modelConfigured(), target, app: app?.href })
      } catch {
        return json(500, { error: 'Could not read saved annotations.' })
      }
    }
    const [notesRoute, filters] = req.url.split('?', 2)
    const params = new URLSearchParams(filters)
    const page = params.get('page')
    const origin = req.headers.origin
    if (notesRoute === applyPath) {
      const ownOrigin = 'http://' + req.headers.host
      if (origin !== ownOrigin && (!page || (!localOrigins.includes(origin) && origin !== app?.origin))) {
        return json(403, { error: 'Open the connected local page to apply edits.' })
      }
      if (page) {
        try {
          const url = appUrl(page)
          if (url.origin !== origin || page !== url.origin + url.pathname || !canApplyPage(page)) {
            return json(403, { error: 'No source target for this page.' })
          }
        } catch {
          return json(400, { error: 'Invalid local page.' })
        }
        res.setHeader('Access-Control-Allow-Origin', origin)
        res.setHeader('Vary', 'Origin')
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
      }
      if (req.method === 'OPTIONS') return send(204, 'text/plain', '')
      if (req.method !== 'POST') return send(405, 'text/plain', 'Use POST')
      if (!modelConfigured()) return json(400, { error: 'No model API key is configured.' })
      if (applying) return json(409, { error: 'An edit is already running.' })
      const isPortfolio = portfolioPages.includes(page)
      const editTarget = isPortfolio ? portfolioPath : target
      const reload = isPortfolio || isDemo
      const readSource = isPortfolio ? () => readPage(portfolioPath, portfolioFile) : readTarget
      applying = true
      try {
        const draft = params.get('draft')
        const records = load(file)
        let notes
        if (draft) {
          const record = pendingEdits.get(draft)
          if (!record || record.page !== page || !records.some(note =>
            note.page === page && note.selector === record.selector && note.note === record.note && note.markup === record.markup)) {
            return json(409, { error: 'The saved note is unavailable for direct edits.' })
          }
          pendingEdits.delete(draft)
          notes = [record]
        } else {
          notes = records.filter(note => page ? note.page === page : applicable(note))
        }
        if (!notes.length) return json(400, { error: 'Save feedback on the page you want to edit first.' })
        const original = readSource()
        if (original.length > 150000) return json(400, { error: 'Choose a source file under 150,000 characters.' })
        const updated = await generateEdits(notes, original)
        if (reload && !updated.includes('<!-- picker -->')) throw new Error('The generated edit removed the picker mount.')
        if (readSource() !== original) {
          return json(409, { error: 'The source changed during generation. Try again with the latest version.' })
        }
        const suffix = randomBytes(8).toString('hex')
        const backup = editTarget + '.uimark-' + suffix + '.bak'
        const temporary = editTarget + '.uimark-' + suffix + '.tmp'
        writeFileSync(backup, original, { flag: 'wx', mode: 0o600 })
        writeFileSync(temporary, updated, { flag: 'wx', mode: reload ? 0o600 : statSync(editTarget).mode & 0o777 })
        renameSync(temporary, editTarget)
        return json(200, { target: editTarget, backup, reload })
      } catch (error) {
        return json(502, { error: error.message })
      } finally {
        applying = false
      }
    }
    if (notesRoute !== notesPath) return send(404, 'text/plain', 'Not found')
    if (origin && app && ![app.origin, ...localOrigins].includes(origin)) {
      return send(403, 'text/plain', 'Use the configured local app origin')
    }
    res.setHeader('Access-Control-Allow-Origin', app && origin ? origin : '*')
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    if (req.method === 'OPTIONS') return send(204, 'text/plain', '')
    if (['GET', 'PATCH', 'DELETE'].includes(req.method)) {
      try {
        const url = appUrl(page)
        if (url.origin !== (origin || 'http://' + req.headers.host) ||
            page !== url.origin + url.pathname) {
          return json(403, { error: 'Use the current local page.' })
        }
      } catch {
        return json(400, { error: 'Invalid local page.' })
      }
    }

    function changeNotes(action) {
      const savedUndo = action.type === 'restore' && undoActions.get(action.token)
      if (action.type === 'restore') {
        if (!savedUndo || savedUndo.page !== page) return json(409, { error: 'Undo expired.' })
        action = { type: 'restore', entries: savedUndo.entries }
      }
      const { notes, removed, conflict } = changePage(file, page, action)
      if (conflict) return json(409, { error: 'This note changed. Open it again.', notes })
      if (savedUndo) undoActions.delete(savedUndo.token)
      let undo
      if (removed.length) {
        undo = randomBytes(18).toString('hex')
        undoActions.set(undo, { token: undo, page, entries: removed })
        setTimeout(() => undoActions.delete(undo), 7000).unref()
      }
      return json(200, { notes, undo, removed: removed.length })
    }

    if (req.method === 'GET' || req.method === 'DELETE') {
      try {
        return req.method === 'GET'
          ? json(200, { notes: load(file).filter(record => record.page === page),
              canApply: canApplyPage(page) && modelConfigured() })
          : changeNotes({ type: 'clear' })
      } catch {
        return json(500, { error: 'Could not update saved notes.' })
      }
    }
    if (req.method !== 'POST' && req.method !== 'PATCH') return send(405, 'text/plain', 'Method not allowed')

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
      if (req.method === 'PATCH') {
        if (!input || !['edit', 'delete', 'restore'].includes(input.type)) {
          return json(400, { error: 'Invalid note action.' })
        }
        if (input.type === 'restore') return changeNotes(input)
        if (!Number.isSafeInteger(input.index) || input.index < 0 || typeof input.selector !== 'string' ||
            typeof input.previous !== 'string' ||
            (input.type === 'edit' && (typeof input.note !== 'string' || !input.note.trim() || input.note.length > 4000))) {
          return json(400, { error: 'Invalid note action.' })
        }
        return changeNotes(input)
      }
      if (!input || !valid(input)) return send(400, 'text/plain', 'Invalid feedback')
      const { record, count } = append(file, input)
      console.log('  +' + count + ' ' + quote(record.selector) + '  ' + quote(record.note))
      if (input.direct === true && modelConfigured() && canApplyPage(record.page)) {
        const draft = randomBytes(18).toString('hex')
        pendingEdits.set(draft, record)
        setTimeout(() => pendingEdits.delete(draft), 60000).unref()
        return json(201, { draft })
      }
      return input.direct === true ? json(201, { saved: true }) : send(201, 'text/plain', 'Saved')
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
    console.log('uimark / listening\n\n  home       http://127.0.0.1:' + port + '/\n  dashboard  http://127.0.0.1:' + port + '/dashboard\n  file       ' + file)
    if (app) console.log('  app   ' + app.href)
    console.log('\nAdd to your local app:\n  ' + (app ? pickerTag(port) : scriptTag) + '\n')
  })
}
