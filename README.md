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

## Model APIs

Air can call Grok, Claude, ChatGPT, and DeepSeek for briefs, chat, and Direct edits. Keys stay in the environment or project `.env`. Copy `.env.example` and set the providers you use:

| Provider | Key | Optional model override | Default model |
| --- | --- | --- | --- |
| Grok | `XAI_API_KEY` or `GROK_API_KEY` | `XAI_MODEL` | `grok-4.7` |
| Claude | `ANTHROPIC_API_KEY` | `ANTHROPIC_MODEL` | `claude-sonnet-5-6` |
| ChatGPT | `OPENAI_API_KEY` | `OPENAI_MODEL` | `gpt-6.2-sol` |
| DeepSeek | `DEEPSEEK_API_KEY` | `DEEPSEEK_MODEL` | `deepseek-flash` |

Set `AIR_PROVIDER` to `grok`, `claude`, `chatgpt`, or `deepseek` to choose the default. If it is unset, Air uses the first configured key in this order: DeepSeek, Grok, Claude, ChatGPT.

```sh
npx uimark providers
npx uimark chat --provider grok "Turn these notes into a short implementation plan"
npx uimark brief --provider claude
```

Missing keys fail with a clear error that names the environment variable to set.

While `npx uimark serve` is running, the loopback server also exposes:

- `GET http://127.0.0.1:4310/api/providers`
- `POST http://127.0.0.1:4310/api/chat` with JSON `{ "provider": "chatgpt", "prompt": "..." }`
- `POST http://127.0.0.1:4310/api/brief` with JSON `{ "provider": "claude" }`

## Direct edits

You can enter a DeepSeek key during setup or set any supported model key in your shell or project `.env`. The setup wizard masks the DeepSeek key and saves it in your user configuration.

Point Air at the source file it should edit:

```sh
npx uimark setup --app http://localhost:5173 --source src/App.tsx
npx uimark serve
```

In the picker, open **Settings** and turn on **Direct edits**. Clicking **Add & apply** sends the new note and target source file to the configured model, saves a backup, applies the edit, and reloads the page. With Direct edits off, notes stay available for copying or exporting. Use `npx uimark brief` for an optional Markdown brief.

## MCP server

Air includes an MCP server for Claude Desktop, Claude Code, Codex, and other MCP clients. The default transport is stdio. Stdio servers must keep stdout reserved for JSON-RPC, so Air writes status messages to stderr.

```sh
npx uimark mcp
npx uimark mcp --file .uimark.json --source src/App.tsx
```

For clients that prefer Streamable HTTP:

```sh
npx uimark mcp --http --port 4311
```

The HTTP endpoint is `http://127.0.0.1:4311/mcp`.

The server exposes tools for listing providers, listing and exporting notes, adding a note, chatting with Grok/Claude/ChatGPT/DeepSeek, generating a brief, and applying edits. It also publishes `air://notes`, `air://schema`, and `air://providers` resources.

Put API keys in the client `env` block. MCP hosts often start with a reduced environment, so a key that works in your terminal may still be missing unless you pass it through.

### Claude Desktop

Add this to `claude_desktop_config.json`:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- Linux: `~/.config/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "air": {
      "command": "npx",
      "args": ["-y", "@krishnachaudhary72/air-cli", "mcp"],
      "env": {
        "XAI_API_KEY": "your-xai-key",
        "ANTHROPIC_API_KEY": "your-anthropic-key",
        "OPENAI_API_KEY": "your-openai-key",
        "DEEPSEEK_API_KEY": "your-deepseek-key"
      }
    }
  }
}
```

From a local checkout, use `node` and the absolute path to `cli.js`:

```json
{
  "mcpServers": {
    "air": {
      "command": "node",
      "args": ["/absolute/path/to/air/cli.js", "mcp", "--file", "/absolute/path/to/.uimark.json"],
      "env": {
        "XAI_API_KEY": "your-xai-key",
        "ANTHROPIC_API_KEY": "your-anthropic-key",
        "OPENAI_API_KEY": "your-openai-key",
        "DEEPSEEK_API_KEY": "your-deepseek-key"
      }
    }
  }
}
```

Quit and reopen Claude Desktop after saving the file.

### Claude Code

From the project directory:

```sh
claude mcp add --transport stdio air -- npx -y @krishnachaudhary72/air-cli mcp
```

Or create `.mcp.json` in the project:

```json
{
  "mcpServers": {
    "air": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@krishnachaudhary72/air-cli", "mcp"],
      "env": {
        "XAI_API_KEY": "${XAI_API_KEY}",
        "ANTHROPIC_API_KEY": "${ANTHROPIC_API_KEY}",
        "OPENAI_API_KEY": "${OPENAI_API_KEY}",
        "DEEPSEEK_API_KEY": "${DEEPSEEK_API_KEY}"
      }
    }
  }
}
```

Restart Claude Code, approve the server if prompted, then run `/mcp` to confirm it is connected.

For Streamable HTTP, start `npx uimark mcp --http` and point Claude Code at the URL:

```json
{
  "mcpServers": {
    "air": {
      "type": "http",
      "url": "http://127.0.0.1:4311/mcp"
    }
  }
}
```

### OpenAI Codex CLI

```sh
codex mcp add air --env XAI_API_KEY="$XAI_API_KEY" --env ANTHROPIC_API_KEY="$ANTHROPIC_API_KEY" --env OPENAI_API_KEY="$OPENAI_API_KEY" --env DEEPSEEK_API_KEY="$DEEPSEEK_API_KEY" -- npx -y @krishnachaudhary72/air-cli mcp
```

Or add this to `~/.codex/config.toml` or a trusted project's `.codex/config.toml`:

```toml
[mcp_servers.air]
command = "npx"
args = ["-y", "@krishnachaudhary72/air-cli", "mcp"]
env_vars = ["XAI_API_KEY", "ANTHROPIC_API_KEY", "OPENAI_API_KEY", "DEEPSEEK_API_KEY"]
tool_timeout_sec = 60
```

For Streamable HTTP:

```sh
npx uimark mcp --http --port 4311
codex mcp add air --url http://127.0.0.1:4311/mcp
```

```toml
[mcp_servers.air]
url = "http://127.0.0.1:4311/mcp"
```

## Run this repository locally

```sh
npm ci
npm start
```

The CLI serves the bundled portfolio at `http://127.0.0.1:4310/` and the feedback dashboard at `http://127.0.0.1:4310/dashboard`. Edits to the bundled pages are saved as `.uimark-portfolio.html` or `.uimark-demo.html` in the working directory.

```sh
npm test
npm run lint
```

To run the Next.js docs and editable Playground:

```sh
npm --prefix apps/portfolio ci
npm run portfolio:dev
```

Open `http://127.0.0.1:3000/` for the docs and `http://127.0.0.1:3000/portfolio` for the Playground. Run `npm run portfolio:picker` in a second terminal to enable the picker. The Install page also offers a standalone CLI ZIP.

## Source layout

- `cli.js` and `src/setup.js` contain the command line and setup wizard.
- `src/server.js`, `src/feedback.js`, and `src/browser/` handle the local server, note storage, picker, and dashboard.
- `src/providers.js` handles Grok, Claude, ChatGPT, and DeepSeek.
- `src/mcp.js` is the MCP server for stdio and Streamable HTTP.
- `examples/` contains the dashboard template and the portfolio shared by the CLI and Next.js.
- `apps/portfolio/` contains the Next.js docs and Playground.

## License

Air is released under the [MIT License](LICENSE).
