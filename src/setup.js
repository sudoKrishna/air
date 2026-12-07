import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { loadEnvFile, stdin, stdout } from 'node:process'
import { emitKeypressEvents } from 'node:readline'
import { appUrl, init, readConfig } from './project.js'

const keyFile = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'uimark', 'deepseek.env')
const green = '\x1b[1;92m'
const reset = '\x1b[0m'
const banner = [
  '  █████╗ ██╗██████╗ ',
  ' ██╔══██╗██║██╔══██╗',
  ' ███████║██║██████╔╝',
  ' ██╔══██║██║██╔══██╗',
  ' ██║  ██║██║██║  ██║',
  ' ╚═╝  ╚═╝╚═╝╚═╝  ╚═╝',
].join('\n')

export function loadSetupKey() {
  if (process.env.DEEPSEEK_API_KEY !== undefined) return
  try {
    loadEnvFile(keyFile)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

function keyboardPrompt(onKey) {
  return new Promise(resolve => {
    const raw = stdin.isRaw
    const flowing = stdin.readableFlowing === true
    emitKeypressEvents(stdin)
    stdin.setRawMode(true)
    stdin.resume()
    function finish(value) {
      stdin.off('keypress', onPress)
      stdin.setRawMode(raw)
      if (!flowing) stdin.pause()
      resolve(value)
    }
    function onPress(input, key = {}) {
      if (key.name === 'escape' || (key.ctrl && key.name === 'c')) return finish(null)
      onKey(input, key, finish)
    }
    stdin.on('keypress', onPress)
  })
}

async function chooseKey() {
  const options = ['Enter a DeepSeek API key', 'Continue without entering a key']
  let selected = 0
  const rows = () => options.map((option, index) => selected === index
    ? green + ' › ' + option + reset : '   ' + option).join('\n')
  stdout.write(rows() + '\n')
  return keyboardPrompt((input, key, finish) => {
    if (key.name === 'return' || key.name === 'enter') return finish(selected === 0)
    if (key.name !== 'up' && key.name !== 'down') return
    selected = (selected + (key.name === 'up' ? -1 : 1) + options.length) % options.length
    stdout.write('\x07\x1b[2A\x1b[J' + rows() + '\n')
  })
}

async function readKey() {
  let value = ''
  const label = ' DeepSeek API key: '
  stdout.write(label)
  const key = await keyboardPrompt((input, pressed, finish) => {
    if (pressed.name === 'return' || pressed.name === 'enter') {
      if (/^[A-Za-z0-9_-]+$/.test(value)) finish(value)
      else stdout.write('\x07')
      return
    }
    if (pressed.name === 'backspace') value = value.slice(0, -1)
    else if (!pressed.ctrl && !pressed.meta && input && /^[A-Za-z0-9_-]+$/.test(input)) value += input
    stdout.write('\r\x1b[2K' + label + '•'.repeat(Math.min(value.length, 24)))
  })
  stdout.write('\n')
  return key
}

export async function setup({ app, port, source }) {
  if (!stdin.isTTY || !stdout.isTTY) throw new Error('Run uimark setup in an interactive terminal.')
  if (app) appUrl(app)
  stdout.write('\n' + green + banner + reset + '\n\n AIR / Uimark setup\n ↑ ↓ to move · Enter to select · Esc to exit\n\n')
  const useKey = await chooseKey()
  if (useKey === null) return
  if (useKey) {
    const key = await readKey()
    if (key === null) return
    mkdirSync(dirname(keyFile), { recursive: true, mode: 0o700 })
    writeFileSync(keyFile, 'DEEPSEEK_API_KEY=' + key + '\n', { mode: 0o600 })
  }
  stdout.write('\n' + green + ' ✓ Setup complete' + reset + '\n')
  if (useKey) stdout.write(' DeepSeek key stored in your user configuration.\n')
  if (app) init(app, port, source)
  const config = readConfig()
  const launchPort = port ?? config.port ?? 4310
  stdout.write(' Run npx uimark serve\n Home       http://127.0.0.1:' + launchPort + '/\n Dashboard  http://127.0.0.1:' + launchPort + '/dashboard\n')
  if (existsSync(new URL('../apps/portfolio/package.json', import.meta.url))) {
    stdout.write(' Next.js    npm run portfolio:dev (default port 3000)\n')
    stdout.write(' Air picker npm run portfolio:picker (in a second terminal)\n')
  }
  stdout.write('\n')
}
