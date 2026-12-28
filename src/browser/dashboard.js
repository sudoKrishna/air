(() => {
  const script = document.currentScript.src
  const workspace = new URL('./workspace', script)
  const applyEndpoint = new URL('./apply', script)
  const list = document.querySelector('#notes')
  const count = document.querySelector('#note-count')
  const notesStatus = document.querySelector('#notes-status')
  const briefStatus = document.querySelector('#brief-status')
  const copy = document.querySelector('#copy-notes')
  let currentNotes = []
  const generate = document.querySelector('#generate')
  const sourceTarget = document.querySelector('#source-target')
  const appLink = document.querySelector('#connected-app')
  let ready = false
  let generating = false
  let snapshot

  const lastChange = sessionStorage.getItem('uimark-last-change')
  if (lastChange) {
    briefStatus.textContent = lastChange
    sessionStorage.removeItem('uimark-last-change')
  }

  async function refresh() {
    try {
      const response = await fetch(workspace)
      if (!response.ok) throw new Error()
      const { notes, applicableCount, deepseek, target, app } = await response.json()
      currentNotes = notes
      copy.disabled = !notes.length
      sourceTarget.textContent = 'Editing ' + target
      if (app && appLink) {
        appLink.href = app
        appLink.hidden = false
      }
      ready = deepseek && applicableCount > 0
      generate.disabled = !ready || generating
      notesStatus.textContent = notes.length ? '' : 'No notes yet. Pick an element to add one.'
      notesStatus.hidden = notes.length > 0
      list.hidden = !notes.length
      count.textContent = String(notes.length)
      generate.title = !deepseek ? 'Set XAI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY, or DEEPSEEK_API_KEY and restart Uimark.' :
        !applicableCount ? 'Add feedback on the page you want to edit.' : ''
      const next = JSON.stringify(notes)
      if (next === snapshot) return
      snapshot = next
      list.replaceChildren(...notes.map(({ selector, note }) => {
        const item = document.createElement('li')
        const target = document.createElement('code')
        const feedback = document.createElement('p')
        target.textContent = selector
        feedback.textContent = note
        item.append(target, feedback)
        return item
      }))
    } catch {
      ready = false
      copy.disabled = true
      generate.disabled = true
      notesStatus.hidden = false
      notesStatus.textContent = 'Could not load feedback. Retrying…'
    } finally {
      setTimeout(refresh, 1500)
    }
  }

  generate.addEventListener('click', async () => {
    if (!ready || generating) return
    generating = true
    generate.disabled = true
    briefStatus.textContent = 'Generating and applying changes…'
    try {
      const response = await fetch(applyEndpoint, { method: 'POST' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      const message = 'Updated ' + data.target + '. Backup: ' + data.backup
      briefStatus.textContent = message
      if (data.reload) {
        sessionStorage.setItem('uimark-last-change', message)
        location.reload()
      }
    } catch (error) {
      briefStatus.textContent = error.message
    } finally {
      generating = false
      generate.disabled = !ready
    }
  })

  copy.addEventListener('click', async () => {
    const format = value => JSON.stringify(value)
    const sections = currentNotes.map(({ page, selector, text, note }, index) => [
      '## Note ' + (index + 1),
      '- Page: ' + format(page),
      '- Selector: ' + format(selector),
      '- Text: ' + format(text),
      '- Feedback: ' + format(note)
    ].join('\n'))
    try {
      await navigator.clipboard.writeText(['# UI feedback', ...sections].join('\n\n'))
      briefStatus.textContent = 'Feedback copied.'
    } catch {
      briefStatus.textContent = 'Clipboard unavailable. Use npx uimark export to copy feedback.'
    }
  })

  refresh()
})()
