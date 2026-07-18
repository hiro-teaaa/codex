# Codex Electron SDK GUI (PoC)

A small Electron desktop app that drives the **Codex TypeScript SDK**
(`sdk/typescript`, published as `@openai/codex-sdk`) and renders a **rich,
structured chat UI** — not a terminal.

Where the [`electron-tui`](../electron-tui) example embeds the real TUI in a
terminal emulator (xterm.js + node-pty), this example consumes the SDK's typed
streaming events and renders each thread item as its own component:

- Chat bubbles for user / assistant messages
- Collapsible **reasoning** ("thinking") blocks
- **Command execution** cards (command, live status, output, exit code)
- **File change** cards with add/modify/delete badges
- **MCP tool call** cards (server.tool, arguments, result/error)
- **Web search** chips and **todo/plan** checklists
- Per-turn **token usage** footer, streaming indicator, and Stop (interrupt)

## Architecture

```
renderer (React)  ──IPC──▶  main process        ──spawn──▶  codex exec --experimental-json
  rich components  ◀─events─  Codex SDK (Thread.runStreamed)  ◀──JSONL ThreadEvents──
```

- `src/main.ts` — creates a `Codex` instance, starts a `Thread`, runs
  `thread.runStreamed(prompt)` and forwards each `ThreadEvent` to the renderer
  over IPC. Supports interrupt via `AbortController` and "New thread" reset.
- `src/preload.ts` — typed `contextBridge` API (`window.codexApi`); no Node
  access is exposed to the renderer.
- `src/renderer/` — React UI that turns the streamed events/items into cards.
- `mock-codex.mjs` — an offline stand-in for the `codex` binary so the GUI can
  be run/tested without auth or network.

Security: `contextIsolation: true`, `nodeIntegration: false`, and a strict CSP
in `index.html`.

## Run

```bash
cd examples/electron-sdk-gui
npm install
npm start          # builds (esbuild) then launches Electron
```

### Offline demo (no auth, no network)

The SDK spawns the `codex` binary under the hood. Point it at the bundled mock
to see the full rich UI with sample events:

```bash
CODEX_BIN="$PWD/mock-codex.mjs" npm start
```

The SDK invokes `CODEX_BIN` directly via `child_process.spawn`, which relies on
the POSIX shebang + executable bit. On Windows, point `CODEX_BIN` at Node and
pass the mock as an argument instead (e.g. via a small `.cmd`/`.ps1` wrapper, or
`node mock-codex.mjs`).

### Against real Codex

Provide a real `codex` binary and credentials:

```bash
export CODEX_BIN=/path/to/codex          # or leave unset to resolve @openai/codex from PATH
export OPENAI_API_KEY=sk-...             # or use an existing `codex login` session
npm start
```

## Configuration (environment variables)

| Var              | Default                    | Meaning                                             |
| ---------------- | -------------------------- | --------------------------------------------------- |
| `CODEX_BIN`      | resolved from `@openai/codex` | Path to the `codex` binary (or the mock).        |
| `CODEX_CWD`      | current directory          | Working directory for the thread.                   |
| `CODEX_GUI_SANDBOX`  | `read-only`            | `read-only` \| `workspace-write` \| `danger-full-access` |
| `CODEX_GUI_APPROVAL` | `never`                | `never` \| `on-request` \| `on-failure` \| `untrusted` |
| `OPENAI_API_KEY` / `CODEX_API_KEY` | —        | API key passed to the SDK.                          |

> Note: this example intentionally does **not** read `CODEX_SANDBOX` — under
> Codex's own sandbox that variable is a marker (e.g. `seatbelt`), not a valid
> SDK sandbox mode.

## Notes

- This is a PoC. It uses the local SDK sources directly (bundled with esbuild),
  so no separate SDK build step is required.
- For deeper control (approvals, steering, resume/fork) the app-server JSON-RPC
  interface is the next step up from the SDK.
