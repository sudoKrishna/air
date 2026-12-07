const block = (heading, text, extra = {}) => ({ heading, text, ...extra })

export const navigation = [
  { title: 'Guide', items: [['Overview', '/'], ['Install', '/install'], ['Features', '/features'], ['Output', '/output'], ['Schema', '/schema'], ['Playground', '/portfolio']] },
  { title: 'Tools', items: [['MCP', '/mcp'], ['API', '/api'], ['Webhooks', '/webhooks']] },
  { title: 'Resources', items: [['Changelog', '/changelog'], ['Blog', '/blog'], ['FAQ', '/faq']] },
]

export const npmInstall = 'npm install -D @krishnachaudhary72/air-cli'

export const overview = {
  title: 'Visual feedback for agents',
  description: 'Air turns UI annotations into structured feedback for coding agents. Click an element, add a note, and paste the output into Claude Code, Codex, Grok, or the AI tool you use.',
}

export const pages = {
  install: {
    title: 'Install Air',
    description: 'Install Air from npm or download the standalone CLI. Both require Node.js 22 or newer.',
    sections: [
      block('Install with npm', 'Run this in the project you want to annotate.', {
        code: npmInstall,
        link: ['View Air on npm', 'https://www.npmjs.com/package/@krishnachaudhary72/air-cli'],
      }),
      block('Connect your project', 'Run setup with the same local URL you open in your browser. DeepSeek is optional.', {
        code: 'npx uimark setup --app http://127.0.0.1:3000\nnpx uimark serve',
      }),
      block('Add the picker in development', 'Place the loader in your development app shell. Start your app, refresh, and look for the Air circle in the bottom-right corner.', {
        code: '<script type="module" src="http://127.0.0.1:4310/connect.js"></script>',
      }),
      block('Standalone download', 'Extract the ZIP and run its cli.js with Node.js if you prefer a local copy without installing an npm dependency.', {
        link: ['Download air-cli.zip', '/download/air-cli.zip'],
      }),
      block('Try the built-in portfolio', 'Open the hosted Playground to add notes and copy them as Markdown. Notes stay in your browser tab. To connect the local CLI while developing this repository, run this command alongside Next.js.', { code: 'node cli.js serve --app http://127.0.0.1:3000/portfolio --source examples/portfolio.html', link: ['Open the portfolio', '/portfolio'] }),
    ],
  },
  features: {
    title: 'Features',
    description: 'The tools available in the Air picker, from first hover to applied edit.',
    sections: [
      block('Inspect and annotate', 'The selection outline resizes as you move between elements, with corner handles and a live width × height label. Click an element and add feedback.'),
      block('Edit saved notes', 'Click a numbered marker to reopen its note. The eye sweeps between annotated and clean views. Deletion offers a short Undo window.'),
      block('Copy or apply', 'Copy notes to paste into a coding model. With a configured DeepSeek key and an editable source, turn on Direct edits to apply new notes from the editor.'),
    ],
  },
  output: {
    title: 'Output',
    description: 'Take your notes from the browser into the coding assistant you already use.',
    sections: [
      block('Copy the current page', 'The toolbar copies Markdown with each note’s page, selector, requested change, and rendered HTML when available.', {
        code: '# UI feedback\n\n## Note 1\n- Page: "http://127.0.0.1:3000/portfolio"\n- Selector: "#work"\n- Feedback: "Give the project rows more breathing room."',
      }),
      block('Export from the terminal', 'Export reads the active note store and writes Markdown to standard output.', {
        code: 'npx uimark export > feedback.md',
        link: ['See the JSON schema', '/schema'],
      }),
    ],
  },
  schema: {
    title: 'Note schema',
    description: 'Air stores notes in a local JSON array. Each entry captures the selected element and the feedback.',
    sections: [
      block('Record fields', 'The required strings are page, selector, element, text, and note. The markup field is optional. Notes must contain at least one non-whitespace character.', {
        code: '{\n  "page": "http://127.0.0.1:3000/portfolio",\n  "selector": "#work",\n  "element": "section",\n  "text": "Work",\n  "note": "Add more spacing between items."\n}',
      }),
      block('Machine-readable schema', 'Use the JSON Schema to validate individual notes before processing an export.', { link: ['Open the note schema', '/schema/annotation.json'] }),
    ],
  },
  mcp: {
    title: 'MCP',
    description: 'Bring Air’s feedback into an agent workspace.',
    sections: [
      block('Use a file handoff', 'Air currently ships a local CLI and a Markdown handoff. Export to a file inside your coding agent’s workspace and ask the agent to read it.', {
        code: 'npx uimark export > feedback.md',
      }),
      block('Native MCP support', 'The CLI does not currently register an MCP server. The local JSON note format is available if you are building your own integration.', { link: ['Read the note schema', '/schema'] }),
    ],
  },
  api: {
    title: 'Local API',
    description: 'Connect the Air picker to a local development server.',
    sections: [
      block('Picker loader', 'The development loader is served by the CLI. Air checks the request origin against the local app URL configured during setup.', {
        code: 'GET http://127.0.0.1:4310/connect.js',
      }),
      block('Notes and source changes', 'The picker uses session-scoped local routes to save and edit notes. The stable handoff for scripts is the CLI export or the JSON note store.', { link: ['See the note format', '/schema'] }),
    ],
  },
  webhooks: {
    title: 'Webhooks',
    description: 'Use exported feedback as the input to your own automation.',
    sections: [
      block('Start with an export', 'Air currently keeps notes local and has no built-in webhook sender. Use the export command when you want to pass reviewed feedback to another system.', {
        code: 'npx uimark export > feedback.md',
      }),
      block('Choose what to share', 'Review the file before attaching it to a ticket or sending it to an external service. Notes can contain selectors and rendered HTML.', { link: ['See export behavior', '/output'] }),
    ],
  },
  changelog: {
    title: 'Changelog',
    description: 'Changes to the Air CLI and browser picker in this workspace.',
    sections: [
      block('Air CLI 0.1.0', 'The CLI is available on npm as @krishnachaudhary72/air-cli.', {
        link: ['View the npm release', 'https://www.npmjs.com/package/@krishnachaudhary72/air-cli/v/0.1.0'],
      }),
      block('Docs and standalone download', 'Added the Air documentation, moved the Next.js portfolio to its own route, and made the CLI available as a ZIP.'),
      block('Direct edits and undo', 'Added optional DeepSeek changes, editable saved markers, and Undo for deleted notes.'),
      block('Picker and terminal setup', 'Added keyboard-driven setup and a browser picker with dimensions and annotation visibility controls.'),
    ],
  },
  blog: {
    title: 'Blog',
    description: 'Practical notes on reviewing interfaces with coding agents.',
    sections: [
      block('Write feedback a model can act on', 'A short guide to selecting the right element, writing an observable outcome, and keeping a change focused.', { link: ['Read the guide', '/blog/clear-ui-feedback'] }),
    ],
  },
  faq: {
    title: 'FAQ',
    description: 'Answers to common questions about the picker, CLI, and Direct edits.',
    sections: [
      block('Do I need a DeepSeek key?', 'A key is optional. You can save, copy, and export notes for another model. Direct edits require a key and an editable source.'),
      block('Why can’t I see Air?', 'Make sure the CLI is running and the app uses the configured local URL. For the built-in Next.js portfolio, follow the picker command on the Install page and open /portfolio.'),
      block('Where are notes stored?', 'By default, notes are saved in .uimark.json in the directory where you run the CLI. Pass --file to use another path.'),
      block('Can I undo a deletion?', 'Yes. The picker shows an Undo action for five seconds after you delete notes.'),
    ],
  },
}

export const article = {
  title: 'Write feedback a model can act on',
  description: 'A useful annotation tells the next person or coding agent what they should be able to verify.',
  sections: [
    block('Start with the smallest useful target', 'Select the button when only its label needs changing. Select the whole row when the gap between its items is the problem.'),
    block('Describe an observable outcome', '“Align the Save button with the input on desktop” gives the model a layout and a condition to check.'),
    block('Separate unrelated requests', 'Keep copy, spacing, and behavior changes in separate notes so each can be reviewed independently.', { link: ['Try it on the portfolio', '/portfolio'] }),
  ],
}
