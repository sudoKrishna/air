import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { strToU8, zipSync } from 'fflate'

const root = resolve(process.cwd(), '../..')
const require = createRequire(resolve(process.cwd(), 'package.json'))
export function createCliArchive() {
  const motion = dirname(require.resolve('framer-motion/package.json'))
  const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
  const archive = {
    'air/cli.js': readFileSync(resolve(root, 'cli.js')),
    'air/LICENSE': readFileSync(resolve(root, 'LICENSE')),
    'air/README.md': strToU8([
      '# Air CLI',
      'Requires Node.js 22 or newer. Run these commands from the project you want to annotate.',
      'Use the absolute path to the extracted air/cli.js.',
      '',
      'npm install --omit=dev',
      'node /path/to/air/cli.js setup --app http://127.0.0.1:3000',
      'node /path/to/air/cli.js serve',
      'node /path/to/air/cli.js mcp',
      '',
      'The setup wizard prints the development script to add to your app.',
      'Open http://127.0.0.1:4310/ to try the built-in portfolio.',
    ].join('\n')),
    'air/.env.example': readFileSync(resolve(root, '.env.example')),
    'air/src/setup.js': readFileSync(resolve(root, 'src/setup.js')),
    'air/src/project.js': readFileSync(resolve(root, 'src/project.js')),
    'air/src/server.js': readFileSync(resolve(root, 'src/server.js')),
    'air/src/feedback.js': readFileSync(resolve(root, 'src/feedback.js')),
    'air/src/deepseek.js': readFileSync(resolve(root, 'src/deepseek.js')),
    'air/src/providers.js': readFileSync(resolve(root, 'src/providers.js')),
    'air/src/api.js': readFileSync(resolve(root, 'src/api.js')),
    'air/src/http.js': readFileSync(resolve(root, 'src/http.js')),
    'air/src/apply.js': readFileSync(resolve(root, 'src/apply.js')),
    'air/src/mcp.js': readFileSync(resolve(root, 'src/mcp.js')),
    'air/src/browser/picker.js': readFileSync(resolve(root, 'src/browser/picker.js')),
    'air/src/browser/dashboard.js': readFileSync(resolve(root, 'src/browser/dashboard.js')),
    'air/examples/demo.html': readFileSync(resolve(root, 'examples/demo.html')),
    'air/examples/portfolio.html': readFileSync(resolve(root, 'examples/portfolio.html')),
    'air/examples/portfolio-motion.js': readFileSync(resolve(root, 'examples/portfolio-motion.js')),
  }
  archive['air/package.json'] = strToU8(JSON.stringify({
    name: 'air-cli', version: manifest.version, private: true, type: 'module', engines: manifest.engines,
    bin: manifest.bin, license: manifest.license, dependencies: manifest.dependencies
  }, null, 2))
  archive['air/vendor/framer-motion.js'] = readFileSync(resolve(motion, 'dist/dom-mini.js'))
  archive['air/vendor/framer-motion.LICENSE.md'] = readFileSync(resolve(motion, 'LICENSE.md'))
  return zipSync(archive, { level: 6 })
}
