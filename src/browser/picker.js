(() => {
  const endpoint = new URL('./notes', document.currentScript.src)
  if (document.querySelector('[data-uimark-picker]')) return
  const host = document.createElement('div')
  host.setAttribute('data-uimark-picker', '')
  const highlightName = 'editor-ask'
  const selectionStyles = document.createElement('style')
  selectionStyles.textContent = `
    :root {
      --uimark-selection-background: rgb(0 0 0 / 16%);
      --uimark-selection-foreground: #000;
    }
    .dark, [data-theme="dark"] {
      --uimark-selection-background: rgb(255 255 255 / 18%);
      --uimark-selection-foreground: #fff;
    }
    ::highlight(editor-ask) {
      background-color: var(--uimark-selection-background);
      color: var(--uimark-selection-foreground);
    }
  `
  document.head.append(selectionStyles)
  const shadow = host.attachShadow({ mode: 'open' })
  shadow.innerHTML = `
    <style>
      :host { all: initial; }
      * { box-sizing: border-box }
      aside { position:fixed; z-index:2147483647; bottom:20px; right:20px; width:max-content;
        max-width:calc(100vw - 40px); font:14px/1.5 system-ui,sans-serif; color:#eef3ee; }
      button, textarea { font:inherit; color:inherit; }
      button { background:#d8c8ff; color:#271847; border:1px solid #d8c8ff; border-radius:8px; padding:8px 12px; cursor:pointer; font-weight:700; }
      button:disabled { opacity:.55; cursor:wait; }
      button:focus-visible, textarea:focus-visible { outline:2px solid #e2d3ff; outline-offset:3px; }
      form, output { background:#211835; border:1px solid #746099; padding:14px; margin-bottom:8px; border-radius:12px; box-shadow:0 8px 30px #0007; }
      form { width:min(360px, calc(100vw - 40px)); }
      textarea { display:block; width:100%; min-height:92px; margin:8px 0; padding:8px;
        border:1px solid #746099; background:#171125; border-radius:8px; resize:vertical; }
      #cancel { background:transparent; color:#eef3ee; border-color:#746099; }
      output { font-family:ui-monospace,monospace; display:block; overflow-wrap:anywhere; max-width:360px; }
      .tools { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:5px; }
      .tools button { box-shadow:0 4px 16px #17112535; }
      .marker { position:fixed; z-index:2147483646; display:grid; place-items:center;
        background:#573b9e; color:#fff; border:2px solid #fff; border-radius:50%;
        width:24px; height:24px; font:700 12px/1 ui-monospace,monospace; pointer-events:none; }
      #toggle { display:inline-flex; align-items:center; gap:8px; }
      .editor-orb {
        width:14px; height:14px; flex:none; border-radius:9999px;
        background:#8270e8;
        background:
          radial-gradient(60% 60% at 30% 28%, oklch(0.88 0.11 225), transparent 70%),
          radial-gradient(65% 65% at 72% 68%, oklch(0.62 0.22 288), transparent 70%),
          linear-gradient(oklch(0.62 0.19 258), oklch(0.72 0.15 238));
      }
      .editor-orb[data-stirring] { animation:orb-stir 2.4s linear infinite; }
      @keyframes orb-stir { to { rotate:1turn; } }
      form:not([hidden]) { animation:selection-enter 220ms cubic-bezier(.23, 1, .32, 1) both; }
      @keyframes selection-enter { from { opacity:0; transform:translateY(4px); } }
      @media (prefers-reduced-motion:reduce) {
        .editor-orb[data-stirring], form:not([hidden]) { animation:none; }
      }
      [hidden] { display:none !important; }
      #target { position:fixed; z-index:2147483646; outline:2px solid #b190ff;
        background:#b190ff25; pointer-events:none; }
    </style>
    <div id="target" hidden></div>
    <div id="markers"></div>
    <aside>
      <output aria-live="polite" hidden></output>
      <form hidden>
        <label for="feedback">Feedback for selected element</label>
        <textarea id="feedback" placeholder="What should change?" required maxlength="4000"></textarea>
        <button type="submit">Save note</button>
        <button type="button" id="cancel">Cancel</button>
      </form>
      <div class="tools" role="group" aria-label="Uimark tools">
        <button id="pause" type="button" aria-pressed="false">Pause motion</button>
        <button id="marker-toggle" type="button" aria-pressed="true">Markers</button>
        <button id="toggle" type="button" aria-pressed="false"><span class="editor-orb" aria-hidden="true"></span><span id="toggle-label">UIMARK</span></button>
      </div>
    </aside>
  `
  document.body.append(host)

  const toggle = shadow.querySelector('#toggle')
  const toggleLabel = shadow.querySelector('#toggle-label')
  const orb = shadow.querySelector('.editor-orb')
  const outline = shadow.querySelector('#target')
  const output = shadow.querySelector('output')
  const form = shadow.querySelector('form')
  const textarea = shadow.querySelector('textarea')
  const save = form.querySelector('[type="submit"]')
  const markers = shadow.querySelector('#markers')
  const markerToggle = shadow.querySelector('#marker-toggle')
  const pause = shadow.querySelector('#pause')
  let pausedAnimations = []
  let pausedVideos = []
  let picking = false
  let selected
  let selectedElement
  let selectionStart
  let selectionFrame

  function message(value) {
    output.textContent = value
    output.hidden = !value
  }

  function setPicking(active) {
    picking = active
    toggle.setAttribute('aria-pressed', String(active))
    toggleLabel.textContent = active ? 'Picking · Esc' : 'UIMARK'
    orb.toggleAttribute('data-stirring', active || Boolean(selected))
    if (!active) {
      cancelAnimationFrame(selectionFrame)
      selectionStart = undefined
    }
    outline.hidden = true
  }

  function close() {
    CSS.highlights?.delete(highlightName)
    selected = undefined
    selectedElement = undefined
    form.reset()
    form.hidden = true
    setPicking(false)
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

  function positionOutline(element) {
    const rect = element.getBoundingClientRect()
    Object.assign(outline.style, {
      left: rect.left + 'px', top: rect.top + 'px',
      width: rect.width + 'px', height: rect.height + 'px'
    })
    outline.hidden = !element.isConnected || !rect.width || !rect.height
  }

  function reposition() {
    positionMarkers()
    if (selectedElement && !outline.hidden) positionOutline(selectedElement)
  }

  window.addEventListener('scroll', reposition, true)
  window.addEventListener('resize', reposition)
  markerToggle.addEventListener('click', () => {
    markers.hidden = !markers.hidden
    markerToggle.setAttribute('aria-pressed', String(!markers.hidden))
  })

  pause.addEventListener('click', () => {
    const active = pause.getAttribute('aria-pressed') === 'true'
    if (active) {
      for (const animation of pausedAnimations) {
        if (animation.playState === 'paused') animation.play()
      }
      for (const video of pausedVideos) {
        if (video.isConnected) video.play().catch(() => {})
      }
      pausedAnimations = []
      pausedVideos = []
    } else {
      pausedAnimations = document.getAnimations().filter(animation => animation.playState === 'running')
      pausedVideos = [...document.querySelectorAll('video')].filter(video => !video.paused)
      pausedAnimations.forEach(animation => animation.pause())
      pausedVideos.forEach(video => video.pause())
    }
    pause.setAttribute('aria-pressed', String(!active))
    pause.textContent = active ? 'Pause motion' : 'Resume motion'
  })

  toggle.addEventListener('click', () => {
    if (save.disabled) return
    if (picking || selected) return close()
    setPicking(true)
    message('Click an element or drag across text')
  })
  shadow.querySelector('#cancel').addEventListener('click', close)

  document.addEventListener('pointermove', event => {
    if (!picking) return
    if (event.target === host || !(event.target instanceof Element)) {
      outline.hidden = true
      return
    }
    positionOutline(event.target)
  }, true)

  document.addEventListener('pointerdown', event => {
    if (!picking || event.target === host || !event.isPrimary || event.button !== 0) return
    selectionStart = event.target
    document.getSelection()?.removeAllRanges()
  }, true)

  function selectedRange() {
    const selection = document.getSelection()
    if (!selectionStart || !selection?.rangeCount || selection.isCollapsed || !selection.toString().trim()) return
    const range = selection.getRangeAt(0)
    if (!range.intersectsNode(selectionStart) || range.intersectsNode(host)) return
    return range
  }

  function capture(target, range) {
    const ancestor = range?.commonAncestorContainer
    const element = ancestor instanceof Element ? ancestor : ancestor?.parentElement ?? target
    const quoted = range?.toString()
    selectedElement = element
    selected = {
      page: (location.origin + location.pathname).slice(0, 4096),
      selector: selectorFor(element),
      element: element.localName.slice(0, 200),
      text: (quoted || element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 300)
    }
    if (selected.selector.length > 4096) {
      selected = undefined
      selectedElement = undefined
      message('Selector is too long. Choose a parent element.')
      return
    }
    if (range && CSS.highlights && typeof Highlight === 'function') {
      CSS.highlights.set(highlightName, new Highlight(range.cloneRange()))
      document.getSelection()?.removeAllRanges()
    }
    setPicking(false)
    if (!range || !CSS.highlights) positionOutline(element)
    message(selected.selector)
    form.hidden = false
    textarea.focus()
  }

  document.addEventListener('pointerup', event => {
    if (!picking || !selectionStart || !event.isPrimary || event.button !== 0) return
    // Some browsers suppress the click at the end of a text drag.
    selectionFrame = requestAnimationFrame(() => {
      const range = selectedRange()
      if (picking && range) capture(selectionStart, range)
      selectionStart = undefined
    })
  }, true)

  document.addEventListener('click', event => {
    if (!picking || event.target === host || !(event.target instanceof Element)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    cancelAnimationFrame(selectionFrame)
    capture(event.target, selectedRange())
  }, true)

  document.addEventListener('keydown', event => {
    const editing = event.composedPath().some(node => node instanceof HTMLElement &&
      (node.matches('input, textarea, select') || node.isContentEditable))
    if (!editing && (event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'f') {
      event.preventDefault()
      toggle.click()
      return
    }
    if (event.key !== 'Escape' || save.disabled || (!picking && !selected)) return
    event.preventDefault()
    close()
  }, true)
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const note = textarea.value.trim()
    if (!selected || !note || save.disabled) return
    for (const button of shadow.querySelectorAll('button')) button.disabled = true
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...selected, note })
      })
      if (!response.ok) throw new Error(await response.text())
      const marker = document.createElement('span')
      marker.className = 'marker'
      marker.target = selectedElement
      marker.textContent = String(markers.childElementCount + 1)
      marker.setAttribute('aria-hidden', 'true')
      markers.append(marker)
      positionMarkers()
      close()
      message('Note saved')
    } catch (error) {
      message('Save failed. ' + error.message)
    } finally {
      for (const button of shadow.querySelectorAll('button')) button.disabled = false
      if (selected) textarea.focus()
      else toggle.focus()
    }
  })
})()
