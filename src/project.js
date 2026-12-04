import { readFileSync, writeFileSync } from 'node:fs'

const configFile = '.uimark.config.json'

export function readConfig() {
  try {
    return JSON.parse(readFileSync(configFile, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return {}
    throw error
  }
}

export function appUrl(value) {
  const url = new URL(value)
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.username || url.password) {
    throw new Error('Use a local HTTP app URL such as http://localhost:5173.')
  }
  return url
}

export function pickerTag(port) {
  return '<script type="module" src="http://127.0.0.1:' + port + '/connect.js"></script>'
}

export function init(app, port, source) {
  if (!app) throw new Error('Pass --app with your local dev server URL.')
  const config = { app: appUrl(app).href, port, ...(source && { source }) }
  writeFileSync(configFile, JSON.stringify(config, null, 2) + '\n')
  console.log('Connected ' + config.app + ' in ' + configFile)
  console.log('\nAdd this once to your development page:\n  ' + pickerTag(port))
  console.log('\nStart your dev server, then run npx uimark serve.')
}
