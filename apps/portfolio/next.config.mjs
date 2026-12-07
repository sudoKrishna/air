import { fileURLToPath } from 'node:url'

export default {
  devIndicators: false,
  outputFileTracingRoot: fileURLToPath(new URL('../..', import.meta.url)),
  outputFileTracingIncludes: {
    '/portfolio-runtime.js': [
      './node_modules/framer-motion/package.json',
      './node_modules/framer-motion/dist/dom-mini.js',
    ],
    '/download/air-cli.zip': [
      './node_modules/framer-motion/package.json',
      './node_modules/framer-motion/dist/dom-mini.js',
      './node_modules/framer-motion/LICENSE.md',
    ],
  },
}
