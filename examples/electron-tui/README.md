# Codex Electron TUI (PoC)

A minimal Electron shell that embeds the **real Codex TUI** inside a terminal
emulator. It runs the actual `codex` binary in a pseudo terminal
([`node-pty`](https://github.com/microsoft/node-pty)) and renders it with
[xterm.js](https://xtermjs.org/). No changes to `codex-rs` are required — this is
purely an alternative window to launch the existing TUI in.

This is approach "3" (terminal embedding): the fastest way to get the TUI's exact
look and feel inside a desktop window. It is a terminal, not a native GUI; for a
custom GUI that drives the same engine, use the `app-server` JSON-RPC interface
(`codex-rs/docs/codex_mcp_interface.md`) instead.

## How it works

```
Electron main (main.js)
  └─ node-pty spawn(CODEX_BIN)  ── stdout ──▶ IPC ──▶ renderer (xterm.js)
                    ▲                                        │
                    └────────── IPC ◀── keystrokes ─────────┘
```

- `main.js` — Electron main process; spawns the pty and bridges data/resize over IPC.
- `preload.js` — safe `contextBridge` IPC surface (`contextIsolation: true`).
- `renderer/` — xterm.js terminal that renders pty output and forwards keystrokes.

## Prerequisites

- Node.js 20+
- A `codex` binary on your `PATH`, or point `CODEX_BIN` at a local build
  (e.g. `codex-rs/target/release/codex`).

## Run

```bash
cd examples/electron-tui
npm install   # postinstall rebuilds node-pty for Electron's ABI
npm start
```

## Configuration (env vars)

| Variable     | Default        | Description                                 |
| ------------ | -------------- | ------------------------------------------- |
| `CODEX_BIN`  | `codex`        | Command run inside the pty.                 |
| `CODEX_ARGS` | _(none)_       | Space-separated args passed to `CODEX_BIN`. |
| `CODEX_CWD`  | home directory | Working directory for the spawned process.  |

Examples:

```bash
# Use a locally built binary
CODEX_BIN=../../codex-rs/target/release/codex npm start

# Smoke-test the terminal plumbing without codex installed
CODEX_BIN=bash npm start
```

## Notes / next steps

- `node-pty` is a native module and is rebuilt for Electron via `@electron/rebuild`
  in the `postinstall` script. If you upgrade Electron, run `npm run rebuild`.
- To ship this, wrap it with `electron-builder`/`electron-forge` and bundle the
  `codex` binary (or resolve it like the npm launcher in `codex-cli/`).
- For richer, non-terminal GUI features, migrate to the `app-server` JSON-RPC API.
