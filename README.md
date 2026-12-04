# Uimark

Uimark is a local CLI for capturing browser feedback as Markdown. It requires Node.js 22 or later and a modern browser.

## Connect a project

From your app's directory, install Uimark as a development dependency and tell it where your app runs.

```sh
npm install --save-dev /path/to/uimark
npx uimark init --app http://localhost:5173
```

Add the script printed by `init` to your development HTML or app shell. At the default Uimark port it looks like this.

```html
<script type="module" src="http://127.0.0.1:4310/connect.js"></script>
```

Start your app as usual. From the same project directory, run `npx uimark serve` and open the app URL printed in the terminal. The script URL stays the same across restarts. Use the same app origin in `init` and in your browser, including the hostname and port. Keep the integration in development builds.

Click **UIMARK** or press **Ctrl/Command+Shift+F**. Click an element or drag across text. A quoted selection stays highlighted while you write your note in browsers that support CSS Custom Highlights. Save the note to place a marker and see it in the terminal. The toolbar also controls markers and can pause the page's running animations and videos.

```sh
npx uimark list
npx uimark export > feedback.md
```

Uimark reads `.uimark.config.json` and stores notes in `.uimark.json` in the directory where you run it. Use `--file path.json` to select another note store. To change the Uimark port, rerun `init` with `--port` and update the script URL in your app.

## Playground and dashboard

Run `npm start` from the Uimark repo, or `npx uimark serve` from an installed project. Open the dashboard URL printed in the terminal to try the playground, see saved feedback, and copy it as Markdown.

## Apply source changes with DeepSeek

Set `DEEPSEEK_API_KEY` in your shell or project `.env`. Set `DEEPSEEK_MODEL` to override the existing default. To choose which source file DeepSeek edits, set it during setup or pass it to `serve`.

```sh
npx uimark init --app http://localhost:5173 --source src/App.tsx
npx uimark serve
```

Annotate the app, then use **Generate changes** in the dashboard. This sends the relevant notes and selected source file to DeepSeek. Uimark writes the edit and saves a backup. Without `--source`, generation applies to the playground and saves its edited copy as `.uimark-demo.html` in the current project. Use `npx uimark brief` to generate an optional Markdown brief.

## Source layout

- `cli.js` handles commands and options.
- `src/project.js`, `src/server.js`, and `src/feedback.js` handle project setup, the local server, and note storage.
- `src/browser/` contains the picker and dashboard scripts.
- `src/deepseek.js` handles the optional DeepSeek integration.
- `examples/demo.html` is the bundled playground.
