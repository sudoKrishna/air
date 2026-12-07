# Air

Air is a local CLI for annotating a running web app and sharing UI feedback with a coding agent. It requires Node.js 22 or newer. [View Air on npm](https://www.npmjs.com/package/@krishnachaudhary72/air-cli).

## Install and connect

From your app's directory, install Air as a development dependency:

```sh
npm install -D @krishnachaudhary72/air-cli
npx uimark setup --app http://localhost:5173
npx uimark serve
```

Use the same hostname and port in setup and in your browser. Add the script printed by setup to your development app shell. With the default Air server port, the script is:

```html
<script type="module" src="http://127.0.0.1:4310/connect.js"></script>
```

Start your app and open its URL. Click the Air button in the corner or press **Ctrl/Command+Shift+F**, then click an element to add a note. The outline shows its dimensions. Expand the element name to inspect the selector and rendered HTML.

The toolbar can pause motion, hide or show annotations, copy this page's notes, or delete them. Click a numbered marker to edit the note. Deleted notes can be restored with **Undo** for five seconds.

```sh
npx uimark list
npx uimark export > feedback.md
```

Air saves its configuration to `.uimark.config.json` and notes to `.uimark.json` in the directory where you run the CLI. Use `--file path.json` to choose a different note store.

## Direct edits with DeepSeek

You can enter a DeepSeek key during setup or set `DEEPSEEK_API_KEY` in your shell or project `.env`. The setup wizard masks the key and saves it in your user configuration. Set `DEEPSEEK_MODEL` to override the default model.

Point Air at the source file it should edit:

```sh
npx uimark setup --app http://localhost:5173 --source src/App.tsx
npx uimark serve
```

In the picker, open **Settings** and turn on **Direct edits**. Clicking **Add & apply** sends the new note and target source file to DeepSeek, saves a backup, applies the edit, and reloads the page. With Direct edits off, notes stay available for copying or exporting. Use `npx uimark brief` for an optional DeepSeek-generated Markdown brief.

## Run this repository locally

```sh
npm ci
npm start
```

The CLI serves the bundled portfolio at `http://127.0.0.1:4310/` and the feedback dashboard at `http://127.0.0.1:4310/dashboard`. Edits to the bundled pages are saved as `.uimark-portfolio.html` or `.uimark-demo.html` in the working directory.

To run the Next.js docs and editable Playground:

```sh
npm --prefix apps/portfolio ci
npm run portfolio:dev
```

Open `http://127.0.0.1:3000/` for the docs and `http://127.0.0.1:3000/portfolio` for the Playground. Run `npm run portfolio:picker` in a second terminal to enable the picker. The Install page also offers a standalone CLI ZIP.

## Source layout

- `cli.js` and `src/setup.js` contain the command line and setup wizard.
- `src/server.js`, `src/feedback.js`, and `src/browser/` handle the local server, note storage, picker, and dashboard.
- `src/deepseek.js` handles the optional DeepSeek integration.
- `examples/` contains the dashboard template and the portfolio shared by the CLI and Next.js.
- `apps/portfolio/` contains the Next.js docs and Playground.

## License

Air is released under the [MIT License](LICENSE).
