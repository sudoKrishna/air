'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

export default function CopyCode({ code }) {
  const [status, setStatus] = useState('')
  const reset = useRef()
  const reduceMotion = useReducedMotion()
  const copied = status === 'Copied'

  useEffect(() => () => clearTimeout(reset.current), [])

  async function copy() {
    clearTimeout(reset.current)
    try {
      await navigator.clipboard.writeText(code)
      setStatus('Copied')
    } catch {
      setStatus('Select the code to copy it')
    }
    reset.current = setTimeout(() => setStatus(''), 1800)
  }

  return (
    <div className="air-code">
      <pre><code>{code}</code></pre>
      <button type="button" onClick={copy} aria-label="Copy command or example" data-copied={copied || undefined}>
        <AnimatePresence initial={false} mode="wait">
          <motion.span
            key={copied ? 'done' : 'copy'}
            aria-hidden="true"
            initial={reduceMotion ? false : { opacity: 0, y: 3, scale: .9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -3, scale: .9 }}
            transition={{ duration: reduceMotion ? 0 : .14 }}
          >
            {copied ? (
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <motion.path d="m4 10 4 4 8-8" initial={{ pathLength: reduceMotion ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduceMotion ? 0 : .22 }} />
              </svg>
            ) : (
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                <rect x="7" y="6" width="9" height="11" rx="1.5" />
                <path d="M13 3H4v11" />
              </svg>
            )}
          </motion.span>
        </AnimatePresence>
      </button>
      <span className="sr-only" role="status">{status}</span>
      {status && !copied && <span className="air-code-status" aria-hidden="true">{status}</span>}
    </div>
  )
}
