import { existsSync } from 'node:fs'
import { join } from 'node:path'
import Script from 'next/script'
import CopyCode from './copy-code'
import { npmInstall } from '../lib/docs'

const video = 'air-overview.mp4'

function PickerIcon({ copy = false }) {
  return (
    <svg className="air-inline-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {copy
        ? <><rect x="7" y="6" width="9" height="11" rx="1.5" /><path d="M13 3H4v11" /></>
        : <path d="M3 5h10M3 9h7M3 13h4m6-5 1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />}
    </svg>
  )
}

export default function AirLanding({ page }) {
  const pickerOrigin = process.env.NODE_ENV === 'development' &&
    (process.env.NEXT_PUBLIC_UIMARK_ORIGIN ?? 'http://127.0.0.1:4310')
  const hasVideo = existsSync(join(process.cwd(), 'public', video))

  return (
    <article className="air-landing" data-uimark-notes-only>
      <header className="air-overview-heading">
        <h1 className="sr-only">{page.title}</h1>
        <div className="air-overview-command"><CopyCode code={npmInstall} /></div>
        <p className="air-intro">{page.description}</p>
      </header>

      <div className="air-overview-video">
        {hasVideo
          ? <video aria-label="Air overview video" src={'/' + video} autoPlay muted loop playsInline controls />
          : <p>Overview video</p>}
      </div>
      <p><a className="air-text-link" href="/portfolio">Try Air on the portfolio</a></p>

      <section id="how-it-works">
        <h2>How you use it</h2>
        <ol>
          <li>Click the <PickerIcon /> icon in the bottom-right corner to activate Air.</li>
          <li><strong>Hover</strong> over an element to see its outline and dimensions.</li>
          <li><strong>Click</strong> any element to add an annotation.</li>
          <li>Write your feedback and click <strong>Add</strong>.</li>
          <li>Click <PickerIcon copy /> to copy formatted Markdown.</li>
          <li>Paste the notes into your coding agent.</li>
        </ol>
      </section>

      <section id="agents">
        <h2>How agents use it</h2>
        <p>Paste the notes into Codex, Claude Code, Grok, or another coding agent with access to your project.</p>
        <ul>
          <li><strong>Page URL</strong> tells the agent where you left the note.</li>
          <li><strong>CSS selector</strong> identifies the element in your code.</li>
          <li><strong>Element text and rendered HTML</strong> show what the browser rendered.</li>
          <li><strong>Your feedback</strong> describes what should change.</li>
        </ul>
        <p>For example, <code>#work</code> tells the agent which part of the page you mean when you ask for more space between project rows.</p>
      </section>

      <section id="best-practices">
        <h2>Best practices</h2>
        <ul>
          <li><strong>Be specific.</strong> “Rename Submit to Send feedback” gives the agent an exact change.</li>
          <li><strong>One issue per annotation.</strong> Separate layout, copy, and behavior changes.</li>
          <li><strong>Include context.</strong> Describe what you saw and what you expected.</li>
          <li><strong>Quote the exact text.</strong> Include the words you want changed when reporting a typo.</li>
          <li><strong>Pause animations</strong> to annotate a specific frame.</li>
        </ul>
      </section>

      <section id="licensing">
        <h2>Licensing</h2>
        <p>Air is released under the <a href="https://opensource.org/license/mit">MIT License</a>. The license text is included with the npm package and the standalone download.</p>
      </section>

      <footer className="air-overview-credits">
        Made by <a href="https://x.com/cha73066">Krishna</a>
      </footer>

      {pickerOrigin && (
        <Script src={new URL('/connect.js', pickerOrigin).href} type="module" strategy="afterInteractive" />
      )}
    </article>
  )
}
