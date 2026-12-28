(() => {
  const endpoint = new URL('./notes', document.currentScript.src)
  const pathname = document.currentScript.dataset.uimarkPage || location.pathname
  const page = (location.origin + pathname).slice(0, 4096)
  const applyEndpoint = new URL('./apply', endpoint)
  applyEndpoint.searchParams.set('page', page)
  const pageEndpoint = new URL(endpoint)
  pageEndpoint.searchParams.set('page', page)
  if (document.querySelector('[data-uimark-picker]')) return
  const demo = document.currentScript.hasAttribute('data-uimark-demo')
  const demoKey = 'air-playground-notes:' + page
  let demoUndo

  async function requestNotes(url, options = {}) {
    if (!demo) return fetch(url, options)
    const stored = JSON.parse(sessionStorage.getItem(demoKey) ?? '[]')
    const method = options.method ?? 'GET'
    if (method === 'GET') return Response.json({ notes: stored, canApply: false })
    const noteAction = options.body && JSON.parse(options.body)
    const removed = []
    if (method === 'POST') {
      stored.push(noteAction)
    } else if (method === 'DELETE') {
      removed.push(...stored.splice(0).map((record, index) => ({ record, index })))
    } else if (noteAction.type === 'restore') {
      if (!demoUndo || demoUndo.token !== noteAction.token || Date.now() > demoUndo.expires) {
        return Response.json({ error: 'Undo expired.' }, { status: 409 })
      }
      for (const { record, index } of demoUndo.removed) stored.splice(index, 0, record)
    } else {
      const { index, selector, previous } = noteAction
      const record = stored[index]
      if (!record || record.selector !== selector || record.note !== previous) {
        return Response.json({ error: 'This note changed. Open it again.', notes: stored }, { status: 409 })
      }
      if (noteAction.type === 'delete') removed.push({ record: stored.splice(index, 1)[0], index })
      else stored[index] = { ...record, note: noteAction.note }
    }
    sessionStorage.setItem(demoKey, JSON.stringify(stored))
    if (noteAction?.type === 'restore') demoUndo = undefined
    if (!removed.length) return Response.json({ notes: stored })
    const token = crypto.randomUUID()
    demoUndo = { token, removed, expires: Date.now() + 7000 }
    return Response.json({ notes: stored, undo: token, removed: removed.length })
  }

  const host = document.createElement('div')
  host.setAttribute('data-uimark-picker', '')
  const shadow = host.attachShadow({ mode: 'open' })
  shadow.innerHTML = `
    <style>
      :host { all:initial; --ease-out:cubic-bezier(.2,.78,.24,1); --ease-in:cubic-bezier(.4,0,.75,.25); }
      * { box-sizing: border-box }
      aside { position:fixed; z-index:2147483647; bottom:20px; right:20px; width:max-content;
        max-width:calc(100vw - 40px); }
      aside, form { font:14px/1.5 system-ui,sans-serif; color:#f4f4f5; }
      button, textarea { font:inherit; color:inherit; }
      button { background:#27272a; color:#a1a1aa; border:1px solid transparent; border-radius:999px; padding:7px 13px; cursor:pointer; font-weight:600; }
      button:not(:disabled):hover { background:#3f3f46; }
      button:disabled { opacity:.55; cursor:wait; }
      button:focus-visible, textarea:focus-visible { outline:2px solid #86efac; outline-offset:3px; }
      form, output { background:#161618; border:1px solid #303035; border-radius:16px;
        box-shadow:0 12px 32px #0006; }
      form { position:fixed; z-index:2147483647; width:min(320px, calc(100vw - 16px));
        max-height:calc(100vh - 16px); overflow:auto; margin:0; padding:14px 16px; }
      form:not([hidden]) { animation:card-in 180ms var(--ease-out) both; }
      @keyframes card-in { from { opacity:.45; transform:translateY(4px) scale(.985); } }
      #selector, pre { display:block; font:11px/1.45 ui-monospace,monospace; overflow-wrap:anywhere; }
      #selector { margin:8px 0 0; color:#a1a1aa; }
      pre { max-height:100px; margin:6px 0 0; overflow:auto; white-space:pre-wrap;
        background:#101012; padding:8px; border-radius:6px; }
      details { margin-bottom:9px; }
      .element-details { display:flow-root; overflow:hidden; }
      summary { display:flex; align-items:baseline; gap:8px; cursor:pointer;
        color:#b4b4bd; font-size:13px; overflow-wrap:anywhere; }
      summary::-webkit-details-marker { display:none; }
      summary::before { content:""; flex:none; width:5px; height:5px; border:solid #85858e;
        border-width:1px 1px 0 0; rotate:45deg; transition:rotate 200ms ease; }
      details[open] summary::before { rotate:135deg; }
      textarea { display:block; width:100%; height:76px; margin:0; padding:9px 10px;
        border:1px solid #48484f; background:#2c2c30; border-radius:9px; resize:none; overflow-y:auto; }
      textarea::placeholder { color:#a1a1aa; }
      textarea:focus { outline:none; border-color:#666670; }
      #editor-heading { margin:0 0 7px; font-size:17px; font-weight:650; line-height:1.25; }
      .form-actions { display:flex; justify-content:flex-end; gap:7px; margin-top:11px; }
      #delete-note { margin-right:auto; }
      #delete-note, #undo { color:#fca5a5; background:#452021; }
      #delete-note:not(:disabled):hover, #undo:not(:disabled):hover { background:#652b2e; }
      #clear, .toast:has(#undo:not([hidden])) output { color:#fca5a5; }
      #clear:not(:disabled):hover { color:#fca5a5; background:#452021; }
      form[data-editing] #add { color:#fff; background:#2563eb; }
      form[data-editing] #add:not(:disabled):hover { background:#1d4ed8; }
      #add { background:#4ade80; color:#052e16; }
      #add:not(:disabled):hover { background:#86efac; }
      .toast { display:flex; align-items:center; width:max-content; max-width:min(330px, calc(100vw - 40px));
        gap:8px; margin:0 0 8px auto; padding:7px 10px; border-radius:999px; background:#161618;
        font-size:12px; box-shadow:0 1px 2px #0003,0 8px 24px #0005,0 0 0 1px #fff2;
        transition:padding 300ms cubic-bezier(.32,.72,0,1); }
      .toast[data-action] { padding:4px 5px 4px 11px; }
      .toast:not([hidden]) { animation:toast-in 300ms cubic-bezier(.32,.72,0,1) both; }
      @keyframes toast-in { from { opacity:0; transform:translateY(6px) scale(.96); } }
      .toast output { background:none; border:0; box-shadow:none; overflow-wrap:anywhere; }
      aside[data-open] .toast { margin-bottom:36px; }
      .tools { position:relative; isolation:isolate; width:48px; height:48px; margin-left:auto; }
      .tools::before { content:""; box-sizing:border-box; position:absolute; z-index:-1; inset:0 0 0 auto;
        width:48px; border-radius:999px; background:#111115;
        box-shadow:0 5px 18px #0006; transition:width 215ms var(--ease-in); }
      aside[data-open] .tools::before { width:264px; transition:width 290ms var(--ease-out); }
      .actions { position:absolute; inset:0 52px 0 auto; display:flex; gap:4px; align-items:center;
        visibility:hidden; transition:visibility 215ms; }
      aside[data-open] .actions { visibility:visible; transition:visibility 0s; }
      .actions button { position:relative; display:grid; place-items:center; width:38px; height:38px;
        padding:0; flex:none; background:transparent; opacity:0; transform:translateX(9px) scale(.88);
        transition:opacity 120ms ease, transform 150ms var(--ease-in), background-color 150ms ease, color 150ms ease; }
      aside[data-open] .actions button { opacity:1; transform:none;
        transition:opacity 165ms ease var(--reveal), transform 240ms var(--ease-out) var(--reveal),
          background-color 150ms ease, color 150ms ease; }
      #pause { --reveal:100ms; }
      #marker-toggle { --reveal:78ms; }
      #copy { --reveal:56ms; }
      #clear { --reveal:34ms; }
      #settings { --reveal:12ms; }
      .actions button:not(:disabled):hover { background:#292933; color:#f4f4f5; }
      .actions svg, #toggle svg { width:18px; height:18px; fill:none; stroke:currentColor;
        stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
      .actions svg { transition:scale 140ms var(--ease-out); }
      .actions button:active svg { scale:.84; }
      .actions button[aria-pressed="true"] { color:#93c5fd; background:#1b2e4d; }
      .actions button::after { content:attr(aria-label); position:absolute; bottom:calc(100% + 7px); left:50%;
        translate:-50% 4px; padding:4px 7px; border-radius:6px; width:max-content;
        background:#242428; color:#f4f4f5; font:11px/16px system-ui,sans-serif;
        opacity:0; visibility:hidden; pointer-events:none;
        transition:opacity 140ms ease, translate 140ms ease, visibility 140ms; }
      .actions button:is(:hover,:focus-visible)::after { opacity:1; visibility:visible; translate:-50% 0; }
      #marker-toggle .eye-slash { opacity:0; transition:opacity 130ms ease; }
      #marker-toggle[aria-pressed="true"] .eye-slash { opacity:1; }
      #marker-toggle[data-blink] svg { animation:eye-blink 210ms var(--ease-out); }
      @keyframes eye-blink { 50% { scale:1 .2; } }
      #pause :is(.play-icon,.pause-icon) { transition:opacity 130ms ease; }
      #pause[aria-pressed="false"] .play-icon, #pause[aria-pressed="true"] .pause-icon { opacity:0; }
      #markers, #target { transition:opacity 160ms ease, visibility 160ms; }
      :host([data-clean]) :is(#markers,#target) { opacity:0; visibility:hidden; }
      #preview-wipe { position:fixed; z-index:2147483645; inset:0 auto 0 0; width:1px;
        background:#93c5fd; box-shadow:0 0 10px #60a5fa; pointer-events:none; }
      #settings-panel { position:absolute; right:0; bottom:54px; width:min(264px, calc(100vw - 40px));
        padding:12px; background:#18181b; border:1px solid #38383d; border-radius:13px;
        box-shadow:0 8px 28px #0006; opacity:0; visibility:hidden; transform:translateY(6px) scale(.98);
        transform-origin:bottom right; transition:opacity 150ms ease, transform 190ms var(--ease-in), visibility 190ms; }
      #settings-panel[data-open] { opacity:1; visibility:visible; transform:none; transition:opacity 160ms ease, transform 220ms var(--ease-out); }
      aside[data-settings] .toast { margin-bottom:146px; }
      #settings-panel h2 { margin:0 0 9px; font-size:14px; }
      .setting-row { display:flex; align-items:center; gap:7px; }
      .setting-row strong { font-size:13px; }
      #direct { position:relative; flex:none; margin-left:auto; width:42px; height:24px; padding:0;
        background:#44444c; border:0; font-size:0; transition:background-color 190ms ease; }
      #direct::before { content:""; position:absolute; top:3px; left:3px; width:18px; height:18px;
        border-radius:50%; background:#f4f4f5; box-shadow:0 1px 3px #0005;
        transform:translateX(0); transition:transform 220ms var(--ease-out); }
      #direct[aria-checked="true"] { background:#2563eb; }
      #direct[aria-checked="true"]::before { transform:translateX(18px); }
      #direct:not(:disabled):hover { background:#52525b; }
      #direct[aria-checked="true"]:not(:disabled):hover { background:#1d4ed8; }
      #direct:disabled { cursor:default; }
      #setting-description { margin:8px 0 0; color:#a1a1aa; font-size:12px; }
      .settings-help { position:relative; }
      #settings-help { width:19px; height:19px; padding:0; font-size:11px; }
      #settings-tip { position:absolute; top:calc(100% + 5px); left:50%; translate:-50% -3px;
        z-index:1; width:170px; padding:6px 8px; border-radius:6px; background:#303036;
        color:#f4f4f5; font-size:11px; visibility:hidden; opacity:0;
        transition:opacity 140ms ease, translate 140ms ease, visibility 140ms; }
      .settings-help:is(:hover,:focus-within) #settings-tip { visibility:visible; opacity:1; translate:-50% 0; }
      .marker { position:fixed; z-index:2147483646; display:grid; place-items:center;
        background:#573b9e; color:#fff; border:0; border-radius:999px;
        width:24px; height:24px; padding:0; font:700 12px/1 ui-monospace,monospace;
        transition:scale 170ms var(--ease-out), width 170ms var(--ease-out), background-color 170ms ease; }
      .marker span { grid-area:1/1; transition:opacity 140ms ease; }
      .marker .marker-edit { opacity:0; display:grid; place-items:center; }
      .marker-edit svg { width:13px; height:13px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
      .marker:is(:hover,:focus-visible) { z-index:2147483647; width:28px; scale:1.08; background:#6c4cb8; }
      .marker:is(:hover,:focus-visible) .marker-edit { opacity:1; }
      .marker:is(:hover,:focus-visible) .marker-number { opacity:0; }
      #toggle { position:relative; display:grid; place-items:center; width:48px; height:48px; padding:0;
        border:0; border-radius:50%; color:#fff; background:transparent;
        transition:background 200ms ease; }
      #toggle[aria-pressed="true"], #toggle[aria-pressed="true"]:not(:disabled):hover { background:#2563eb; }
      #note-count { position:absolute; top:-4px; right:-4px; display:grid; place-items:center;
        min-width:20px; height:20px; padding:0 4px; border-radius:999px;
        background:#60a5fa; color:#101b30; font:750 11px/1 system-ui,sans-serif;
        font-variant-numeric:tabular-nums; box-shadow:0 2px 7px #0006; }
      aside[data-open] #note-count { display:none; }
      #toggle svg { position:absolute; opacity:0; scale:.55; rotate:-60deg;
        transition:opacity 180ms ease, scale 200ms ease, rotate 200ms ease; }
      #toggle[aria-pressed="true"] svg { opacity:1; scale:1; rotate:0deg; }
      #toggle[aria-pressed="true"] .editor-orb { opacity:.26; scale:.8; }
      aside[data-paused] .editor-orb { animation-play-state:paused; }
      #toggle:not(:disabled):hover { background:#18181b; }
      .editor-orb {
        width:19px; height:19px; flex:none; border-radius:9999px;
        background:#8270e8; transition:opacity 180ms ease, scale 200ms var(--ease-out);
        background:
          radial-gradient(60% 60% at 30% 28%, oklch(0.88 0.11 225), transparent 70%),
          radial-gradient(65% 65% at 72% 68%, oklch(0.62 0.22 288), transparent 70%),
          linear-gradient(oklch(0.62 0.19 258), oklch(0.72 0.15 238));
      }
      .editor-orb[data-stirring] { animation:orb-stir 2.4s linear infinite; }
      @keyframes orb-stir { to { rotate:1turn; } }
      @media (prefers-reduced-motion:reduce) {
        .editor-orb[data-stirring], #marker-toggle[data-blink] svg, form:not([hidden]), .toast:not([hidden]) { animation:none; }
        .tools::before, aside[data-open] .tools::before, .actions, aside[data-open] .actions,
        .actions button, aside[data-open] .actions button, .actions button::after, .actions svg,
        #toggle, #toggle svg, .editor-orb, #markers, #target, .marker, .marker span, .toast,
        #settings-panel, #settings-panel[data-open], #settings-tip, #direct, #direct::before { transition:none; }
      }
      [hidden] { display:none !important; }
      #target { position:fixed; z-index:2147483646; outline:1px solid var(--selection);
        pointer-events:none; }
      #target[data-selected] { outline-width:2px; }
      #target[data-moving] {
        transition:left 190ms var(--ease-out), top 190ms var(--ease-out),
          width 190ms var(--ease-out), height 190ms var(--ease-out), opacity 160ms ease, visibility 160ms;
      }
      .handle { position:absolute; width:7px; height:7px; left:0; top:0;
        background:white; border:1px solid var(--selection); translate:-50% -50%; }
      .handle:nth-child(2n) { left:100%; }
      .handle:nth-child(n+3) { top:100%; }
      #dimensions { position:absolute; left:var(--badge-left); top:calc(100% + 6px);
        translate:-50% 0; display:flex; gap:4px; align-items:center; border-radius:4px;
        padding:2px 5px; white-space:nowrap; background:var(--selection); color:#111;
        font:600 11px/16px ui-monospace,monospace; }
      #target[data-badge-above] #dimensions { top:auto; bottom:calc(100% + 6px); }
      .dimension { display:block; position:relative; overflow:hidden; }
      .dimension-current, .dimension-previous { display:block; }
      .dimension-current[data-roll] { animation:dimension-in 180ms ease-out both; }
      .dimension-previous { position:absolute; inset:0; animation:dimension-out 180ms ease-out both; }
      @keyframes dimension-in { from { transform:translateY(-100%); opacity:0; } }
      @keyframes dimension-out { to { transform:translateY(100%); opacity:0; } }
      @media (prefers-reduced-motion:reduce) {
        #target[data-moving], summary::before { transition:none; }
        .dimension-current[data-roll] { animation:none; }
        .dimension-previous { display:none; }
      }
    </style>
    <div id="target" aria-hidden="true" hidden>
      <i class="handle"></i><i class="handle"></i><i class="handle"></i><i class="handle"></i>
      <div id="dimensions"><span class="dimension"></span><span>×</span><span class="dimension"></span></div>
    </div>
    <div id="preview-wipe" aria-hidden="true" hidden></div>
    <div id="markers"></div>
    <aside>
      <div class="toast" hidden>
        <output aria-live="polite"></output>
        <button id="undo" type="button" hidden>Undo</button>
      </div>
      <div class="tools" role="group" aria-label="Uimark tools">
        <div class="actions" inert>
          <button id="pause" type="button" aria-label="Pause motion" aria-pressed="false">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path class="pause-icon" d="M9 5v14m6-14v14"/><path class="play-icon" d="m9 5 11 7-11 7z"/></svg>
          </button>
          <button id="marker-toggle" type="button" aria-label="Hide annotations" aria-pressed="false">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/><path class="eye-slash" d="m4 4 16 16"/></svg>
          </button>
          <button id="copy" type="button" aria-label="Copy notes for the model">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 5V4H4v12h1"/></svg>
          </button>
          <button id="clear" type="button" aria-label="Delete all notes on this page">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13m-8 3v6m4-6v6"/></svg>
          </button>
          <button id="settings" type="button" aria-label="Settings" aria-expanded="false" aria-controls="settings-panel">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3h4l.6 2.7 1.5.8 2.6-.9 2 3.5-2 1.8v2.2l2 1.8-2 3.5-2.6-.9-1.5.8L14 21h-4l-.6-2.7-1.5-.8-2.6.9-2-3.5 2-1.8v-2.2l-2-1.8 2-3.5 2.6.9 1.5-.8L10 3Z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
        </div>
        <button id="toggle" type="button" aria-label="Uimark" title="Uimark" aria-pressed="false">
          <span class="editor-orb" aria-hidden="true"></span>
          <span id="note-count" aria-hidden="true" hidden></span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <section id="settings-panel" aria-labelledby="settings-heading" inert>
        <h2 id="settings-heading">Settings</h2>
        <div class="setting-row">
          <strong id="direct-label">Direct edits</strong>
          <span class="settings-help">
            <button id="settings-help" type="button" aria-label="About direct edits" aria-describedby="settings-tip">?</button>
            <span id="settings-tip" role="tooltip">On sends each new note to the configured model when you click Add. Off saves notes for copying.</span>
          </span>
          <button id="direct" type="button" role="switch" aria-labelledby="direct-label" aria-describedby="setting-description" aria-checked="false" disabled>Off</button>
        </div>
        <p id="setting-description">Checking model availability…</p>
      </section>
    </aside>
    <form aria-labelledby="editor-heading" hidden>
      <h2 id="editor-heading">Add note</h2>
      <details>
        <summary id="element-name" title="Show selector and rendered HTML"></summary>
        <div class="element-details">
          <code id="selector"></code>
          <pre aria-label="Rendered HTML"></pre>
        </div>
      </details>
      <textarea id="feedback" aria-label="What should change?" placeholder="What should change?" required maxlength="4000"></textarea>
      <div class="form-actions">
        <button type="button" id="delete-note" hidden>Delete</button>
        <button type="button" id="cancel">Cancel</button>
        <button type="submit" id="add">Add</button>
      </div>
    </form>
  `
  document.body.append(host)

  const toggle = shadow.querySelector('#toggle')
  const toolbar = shadow.querySelector('aside')
  const actions = toolbar.querySelector('.actions')
  const orb = shadow.querySelector('.editor-orb')
  const noteCount = shadow.querySelector('#note-count')
  const outline = shadow.querySelector('#target')
  const dimensions = outline.querySelector('#dimensions')
  const [widthLabel, heightLabel] = dimensions.querySelectorAll('.dimension')
  const colors = ['#65b7ff', '#62e5a0', '#ff8588', '#ffdc70', '#c5a8ff', '#ffa86b']
  let colorIndex = -1
  let outlinedElement
  const output = shadow.querySelector('output')
  const toast = shadow.querySelector('.toast')
  const undo = shadow.querySelector('#undo')
  const previewWipe = shadow.querySelector('#preview-wipe')
  let wipeAnimation
  const deleteNote = shadow.querySelector('#delete-note')
  const form = shadow.querySelector('form')
  const textarea = shadow.querySelector('textarea')
  const details = form.querySelector('details')
  const detailBody = details.querySelector('.element-details')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let detailAnimation
  let detailsExpanded = false
  const save = form.querySelector('[type="submit"]')
  const markers = shadow.querySelector('#markers')
  const markerToggle = shadow.querySelector('#marker-toggle')
  const pause = shadow.querySelector('#pause')
  const copy = shadow.querySelector('#copy')
  const settings = shadow.querySelector('#settings')
  const settingsPanel = shadow.querySelector('#settings-panel')
  const direct = shadow.querySelector('#direct')
  const settingDescription = shadow.querySelector('#setting-description')
  const preferenceKey = 'uimark-direct-edits'
  let settingsOpen = false
  let directEdits = false
  try { directEdits = localStorage.getItem(preferenceKey) === 'on' } catch {}
  const clear = shadow.querySelector('#clear')
  let notes = []
  let editIndex
  let undoToken
  let undoTimer
  let canApply = false
  let changing = false
  let pausedAnimations = []
  let blinkTimer
  let picking = false
  let selected
  let selectedElement

  function message(value, action) {
    if (undoToken && !action) return
    if (undoToken && action === 'status') {
      clearTimeout(undoTimer)
      undoToken = undefined
    }
    output.textContent = value
    undo.hidden = action !== 'undo'
    toast.toggleAttribute('data-action', Boolean(action))
    toast.hidden = !value
  }

  try {
    if (sessionStorage.getItem('uimark-direct-result') === page) {
      sessionStorage.removeItem('uimark-direct-result')
      message('Changes applied')
    }
  } catch {}

  function offerUndo(result) {
    clearTimeout(undoTimer)
    undoToken = result.undo
    message(result.removed === 1 ? 'Note deleted' : result.removed + ' notes deleted', 'undo')
    undoTimer = setTimeout(() => {
      undoToken = undefined
      message('')
    }, 5000)
  }

  function setPicking(active) {
    picking = active
    const open = active || Boolean(selected)
    toolbar.toggleAttribute('data-open', open)
    actions.inert = !open
    toggle.setAttribute('aria-pressed', String(open))
    updateLauncherLabel()
    orb.toggleAttribute('data-stirring', open)
    if (!open) setSettings(false)
    if (active || !selected) clearOutline()
  }

  function setSettings(open) {
    settingsOpen = open
    settings.setAttribute('aria-expanded', String(open))
    settingsPanel.toggleAttribute('data-open', open)
    settingsPanel.inert = !open
    toolbar.toggleAttribute('data-settings', open)
    if (open && picking) clearOutline()
  }

  function updateDirectMode() {
    const enabled = canApply && directEdits
    direct.disabled = !canApply || save.disabled
    direct.setAttribute('aria-checked', String(enabled))
    direct.textContent = enabled ? 'On' : 'Off'
    settingDescription.textContent = demo ? 'Playground notes stay in this tab. Use the local CLI for direct edits.'
      : !canApply ? 'Requires a Grok, Claude, ChatGPT, or DeepSeek key and an editable source.'
      : enabled ? 'Pick an element and click Add & apply.' : 'Add saves notes for copying.'
    if (editIndex === undefined) save.textContent = enabled ? 'Add & apply' : 'Add'
  }

  settings.addEventListener('click', () => setSettings(!settingsOpen))
  direct.addEventListener('click', () => {
    if (!canApply || changing || save.disabled) return
    directEdits = !directEdits
    try { localStorage.setItem(preferenceKey, directEdits ? 'on' : 'off') } catch {}
    updateDirectMode()
  })

  function close(keepOpen = false) {
    if (selectedElement) resizeObserver.unobserve(selectedElement)
    selected = undefined
    selectedElement = undefined
    editIndex = undefined
    form.reset()
    form.hidden = true
    detailAnimation?.cancel()
    detailAnimation = undefined
    detailsExpanded = false
    details.open = false
    outline.removeAttribute('data-selected')
    setPicking(keepOpen)
    message('')
    toggle.focus()
  }

  function selectorFor(element) {
    const parts = []
    for (let node = element; node; node = node.parentElement) {
      const tag = CSS.escape(node.localName)
      if (node.id) {
        const id = '#' + CSS.escape(node.id)
        if (document.querySelectorAll(id).length === 1) {
          parts.unshift(id)
          break
        }
      }
      const siblings = node.parentElement
        ? [...node.parentElement.children].filter(child => child.localName === node.localName)
        : []
      parts.unshift(siblings.length > 1 ? tag + ':nth-of-type(' + (siblings.indexOf(node) + 1) + ')' : tag)
    }
    return parts.join(' > ')
  }

  function positionMarkers() {
    for (const marker of markers.children) {
      const rect = marker.target.getBoundingClientRect()
      marker.hidden = !marker.target.isConnected || !rect.width || !rect.height ||
        rect.bottom < 0 || rect.right < 0 || rect.top > innerHeight || rect.left > innerWidth
      marker.style.left = Math.max(0, Math.min(innerWidth - 24, rect.right - 10)) + 'px'
      marker.style.top = Math.max(0, rect.top - 10) + 'px'
    }
  }

  function clearOutline() {
    outlinedElement = undefined
    outline.hidden = true
  }

  function updateDimension(label, pixels, roll) {
    const value = Math.round(pixels) + 'px'
    const current = label.firstElementChild
    if (current?.textContent === value) return
    const next = document.createElement('span')
    next.className = 'dimension-current'
    next.textContent = value
    label.replaceChildren(next)
    if (roll && current) {
      next.setAttribute('data-roll', '')
      current.className = 'dimension-previous'
      current.addEventListener('animationend', () => current.remove(), { once: true })
      label.append(current)
    }
  }

  function positionOutline(element, animate = false) {
    const rect = element.getBoundingClientRect()
    if (!element.isConnected || !rect.width || !rect.height ||
        rect.bottom < 0 || rect.top > innerHeight || rect.right < 0 || rect.left > innerWidth) {
      clearOutline()
      return
    }
    const moving = animate && !outline.hidden
    if (element !== outlinedElement) {
      const step = 1 + Math.floor(Math.random() * (colors.length - 1))
      colorIndex = colorIndex < 0 ? Math.floor(Math.random() * colors.length) : (colorIndex + step) % colors.length
      outline.style.setProperty('--selection', colors[colorIndex])
      outlinedElement = element
    }
    outline.toggleAttribute('data-moving', moving)
    outline.hidden = false
    Object.assign(outline.style, {
      left: rect.left + 'px', top: rect.top + 'px',
      width: rect.width + 'px', height: rect.height + 'px'
    })
    updateDimension(widthLabel, rect.width, moving || Boolean(selected))
    updateDimension(heightLabel, rect.height, moving || Boolean(selected))
    const padding = dimensions.offsetWidth / 2 + 4
    const center = Math.max(padding, Math.min(innerWidth - padding, rect.left + rect.width / 2))
    outline.style.setProperty('--badge-left', (center - rect.left) + 'px')
    outline.toggleAttribute('data-badge-above', rect.bottom + 26 > innerHeight && rect.top >= 26)
  }

  function reposition() {
    positionMarkers()
    if (selectedElement) {
      positionOutline(selectedElement)
      positionForm()
    } else if (outlinedElement) {
      positionOutline(outlinedElement)
    }
  }

  window.addEventListener('scroll', reposition, true)
  window.addEventListener('resize', reposition)
  function updateLauncherLabel() {
    const label = toolbar.hasAttribute('data-open') ? 'Close Uimark (Esc)' : notes.length
      ? 'Uimark, ' + notes.length + (notes.length === 1 ? ' saved note' : ' saved notes')
      : 'Uimark'
    toggle.title = label
    toggle.setAttribute('aria-label', label)
  }

  function renderMarkers() {
    noteCount.textContent = String(notes.length)
    noteCount.hidden = notes.length === 0
    updateLauncherLabel()
    markers.replaceChildren()
    for (const [index, note] of notes.entries()) {
      let target
      try {
        target = document.querySelector(note.selector)
      } catch {
        continue
      }
      if (!target) continue
      const marker = document.createElement('button')
      marker.type = 'button'
      marker.className = 'marker'
      marker.target = target
      marker.setAttribute('aria-label', 'Edit note ' + (index + 1))
      marker.innerHTML = '<span class="marker-number" aria-hidden="true"></span><span class="marker-edit" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m14 5 5 5M4 20l4-.9L20 7l-3-3L5 16z"/></svg></span>'
      marker.firstElementChild.textContent = String(index + 1)
      marker.addEventListener('click', () => {
        if (!changing && (!selected || editIndex !== index)) capture(target, index)
      })
      markers.append(marker)
    }
    positionMarkers()
  }

  const initialNotes = requestNotes(pageEndpoint).then(async response => {
    if (!response.ok) throw new Error('Could not load saved notes')
    const data = await response.json()
    notes = data.notes
    canApply = data.canApply && !document.querySelector('[data-uimark-notes-only]')
    updateDirectMode()
    renderMarkers()
  }).catch(updateDirectMode)

  markerToggle.addEventListener('click', () => {
    const clean = host.toggleAttribute('data-clean')
    markerToggle.setAttribute('aria-pressed', String(clean))
    markerToggle.setAttribute('aria-label', clean ? 'Show annotations' : 'Hide annotations')
    if (!reducedMotion.matches) {
      wipeAnimation?.cancel()
      previewWipe.hidden = false
      const edges = clean ? ['0vw', '100vw'] : ['100vw', '0vw']
      wipeAnimation = previewWipe.animate([
        { transform: 'translateX(' + edges[0] + ')', opacity: 0 },
        { opacity: .85, offset: .16 },
        { transform: 'translateX(' + edges[1] + ')', opacity: 0 },
      ], { duration: 340, easing: 'cubic-bezier(.32,.72,0,1)' })
      wipeAnimation.onfinish = () => { previewWipe.hidden = true }
    }
    markerToggle.removeAttribute('data-blink')
    void markerToggle.offsetWidth
    markerToggle.setAttribute('data-blink', '')
    clearTimeout(blinkTimer)
    blinkTimer = setTimeout(() => markerToggle.removeAttribute('data-blink'), 220)
  })

  pause.addEventListener('click', () => {
    const paused = toolbar.toggleAttribute('data-paused')
    if (paused) {
      pausedAnimations = document.getAnimations().filter(animation => animation.playState === 'running')
      pausedAnimations.forEach(animation => animation.pause())
    } else {
      pausedAnimations.forEach(animation => {
        if (animation.playState === 'paused') animation.play()
      })
      pausedAnimations = []
    }
    pause.setAttribute('aria-pressed', String(paused))
    pause.setAttribute('aria-label', paused ? 'Resume motion' : 'Pause motion')
  })

  copy.addEventListener('click', async () => {
    await initialNotes
    if (!notes.length) return message('No notes to copy')
    const sections = notes.map((note, index) => [
      '## Note ' + (index + 1),
      '- Page: ' + JSON.stringify(note.page),
      '- Selector: ' + JSON.stringify(note.selector),
      '- Feedback: ' + JSON.stringify(note.note),
      ...(note.markup ? ['- Rendered HTML: ' + JSON.stringify(note.markup)] : [])
    ].join('\n'))
    try {
      await navigator.clipboard.writeText(['# UI feedback', ...sections].join('\n\n'))
      message('Notes copied')
    } catch {
      message(demo ? 'Clipboard unavailable.' : 'Clipboard unavailable. Run npx uimark export.')
    }
  })

  async function changeNotes(action, method = 'PATCH') {
    if (changing) return
    changing = true
    try {
      await initialNotes
      const response = await requestNotes(pageEndpoint, action ? {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action)
      } : { method })
      const result = await response.json()
      if (Array.isArray(result.notes)) {
        notes = result.notes
        renderMarkers()
      }
      if (!response.ok) throw new Error(result.error)
      return result
    } finally {
      changing = false
    }
  }

  clear.addEventListener('click', async () => {
    if (changing || save.disabled) return
    try {
      const result = await changeNotes(null, 'DELETE')
      if (selected) close(true)
      if (result.undo) offerUndo(result)
      else message('No notes to delete')
    } catch (error) {
      message(error.message)
    }
  })

  undo.addEventListener('click', async () => {
    if (!undoToken || changing || save.disabled) return
    const token = undoToken
    clearTimeout(undoTimer)
    try {
      await changeNotes({ type: 'restore', token })
      undoToken = undefined
      message('Notes restored')
    } catch (error) {
      undoToken = undefined
      message(error.message)
    }
  })

  deleteNote.addEventListener('click', async () => {
    if (editIndex === undefined || changing || save.disabled) return
    try {
      const result = await changeNotes({ type: 'delete', index: editIndex, selector: selected.selector, previous: selected.note })
      close(true)
      offerUndo(result)
    } catch (error) {
      message(error.message)
    }
  })

  toggle.addEventListener('click', () => {
    if (save.disabled || changing) return
    if (picking || selected) return close()
    setPicking(true)
    message('Click the element you want to edit')
  })
  shadow.querySelector('#cancel').addEventListener('click', () => close(true))

  details.querySelector('summary').addEventListener('click', event => {
    event.preventDefault()
    const from = detailBody.getBoundingClientRect().height
    detailAnimation?.cancel()
    detailsExpanded = !detailsExpanded
    if (reducedMotion.matches) {
      details.open = detailsExpanded
      detailAnimation = undefined
      return
    }
    details.open = true
    const to = detailsExpanded ? detailBody.getBoundingClientRect().height : 0
    detailAnimation = detailBody.animate(
      [{ height: from + 'px' }, { height: to + 'px' }],
      { duration: 200, easing: 'ease-out' }
    )
    detailAnimation.onfinish = () => {
      details.open = detailsExpanded
      detailAnimation = undefined
    }
  })

  document.addEventListener('pointermove', event => {
    if (!picking || settingsOpen || save.disabled) return
    if (event.target === host || !(event.target instanceof Element)) {
      clearOutline()
      return
    }
    if (event.target !== outlinedElement) positionOutline(event.target, true)
  }, true)

  function positionForm() {
    const rect = selectedElement.getBoundingClientRect()
    const width = form.offsetWidth
    const height = form.offsetHeight
    const clamp = (value, edge) => Math.max(8, Math.min(value, edge - 8))
    let left = rect.left
    let top = rect.bottom + (outline.hasAttribute('data-badge-above') ? 8 : 32)
    if (top + height > innerHeight - 8) {
      const aboveGap = outline.hasAttribute('data-badge-above') ? 32 : 8
      if (rect.top - height >= aboveGap + 8) {
        top = rect.top - height - aboveGap
      } else if (rect.right + width <= innerWidth - 16) {
        left = rect.right + 8
        top = rect.top
      } else if (rect.left - width >= 16) {
        left = rect.left - width - 8
        top = rect.top
      }
    }
    form.style.left = clamp(left, innerWidth - width) + 'px'
    form.style.top = clamp(top, innerHeight - height) + 'px'
  }

  const resizeObserver = new ResizeObserver(reposition)
  resizeObserver.observe(form)

  function capture(element, index) {
    const selector = selectorFor(element)
    if (selector.length > 4096) {
      message('Selector is too long. Choose a parent element.')
      return
    }
    const markup = element.outerHTML
    if (selectedElement) resizeObserver.unobserve(selectedElement)
    editIndex = index
    selectedElement = element
    selected = index === undefined ? {
      page,
      selector,
      element: element.localName.slice(0, 200),
      text: (element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 300),
      markup: markup.slice(0, 6000)
    } : notes[index]
    form.toggleAttribute('data-editing', index !== undefined)
    form.querySelector('#editor-heading').textContent = index === undefined ? 'Add note' : 'Edit note'
    deleteNote.hidden = index === undefined
    save.textContent = index === undefined ? (canApply && directEdits ? 'Add & apply' : 'Add') : 'Save'
    textarea.value = selected.note || ''
    setPicking(false)
    outline.setAttribute('data-selected', '')
    message('')
    const identifier = element.id ? '#' + element.id : element.classList[0]
    form.querySelector('#element-name').textContent = [element.localName, identifier]
      .filter(Boolean).join(' ').slice(0, 100)
    form.querySelector('#selector').textContent = selector
    form.querySelector('pre').textContent = (selected.markup ?? markup.slice(0, 6000)) + (markup.length > 6000 ? '…' : '')
    form.hidden = false
    resizeObserver.observe(element)
    positionOutline(element, true)
    positionForm()
    textarea.focus({ preventScroll: true })
  }

  function interceptSelection(event) {
    if (event.target === host || !(event.target instanceof Element)) return
    if (settingsOpen && event.type === 'click') {
      setSettings(false)
      if (picking) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
      return
    }
    if (!picking || settingsOpen || save.disabled) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.type === 'click') capture(event.target)
  }

  document.addEventListener('mousedown', interceptSelection, true)
  document.addEventListener('click', interceptSelection, true)

  document.addEventListener('keydown', event => {
    const editing = event.composedPath().some(node => node instanceof HTMLElement &&
      (node.matches('input, textarea, select') || node.isContentEditable))
    if (!editing && (event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'f') {
      event.preventDefault()
      toggle.click()
      return
    }
    if (event.key !== 'Escape' || save.disabled) return
    if (settingsOpen) {
      event.preventDefault()
      setSettings(false)
      settings.focus()
      return
    }
    if (!picking && !selected) return
    event.preventDefault()
    close()
  }, true)
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const note = textarea.value.trim()
    if (!selected || !note || save.disabled || changing) return
    const applyDirectly = editIndex === undefined && canApply && directEdits
    let draft
    for (const button of shadow.querySelectorAll('button')) button.disabled = true
    try {
      await initialNotes
      if (editIndex === undefined) {
        const response = await requestNotes(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...selected, note, direct: applyDirectly })
        })
        if (!response.ok) throw new Error(await response.text())
        if (applyDirectly) ({ draft } = await response.json())
        notes.push({ ...selected, note })
        renderMarkers()
      } else {
        await changeNotes({ type: 'edit', index: editIndex, selector: selected.selector, previous: selected.note, note })
      }
      close(true)
      if (applyDirectly) {
        if (!draft) return message('Note saved. Direct edits are unavailable.', 'status')
        message('Applying note with the configured model…', 'status')
        try {
          const url = new URL(applyEndpoint)
          url.searchParams.set('draft', draft)
          const response = await fetch(url, { method: 'POST' })
          const result = await response.json()
          if (!response.ok) throw new Error(result.error)
          message('Changes applied. Reloading…', 'status')
          try { sessionStorage.setItem('uimark-direct-result', page) } catch {}
          location.reload()
        } catch (error) {
          message('Note saved. ' + (error.message || 'Could not apply changes.'), 'status')
        }
      } else {
        message('Note saved')
      }
    } catch (error) {
      message('Save failed. ' + error.message)
    } finally {
      for (const button of shadow.querySelectorAll('button')) button.disabled = false
      updateDirectMode()
      if (selected) textarea.focus()
      else toggle.focus()
    }
  })
})()
