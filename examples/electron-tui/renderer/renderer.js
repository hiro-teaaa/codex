"use strict";

const term = new window.Terminal({
  cursorBlink: true,
  fontFamily: 'Menlo, Monaco, "DejaVu Sans Mono", "Courier New", monospace',
  fontSize: 13,
  allowProposedApi: true,
  theme: {
    background: "#1e1e1e",
    foreground: "#d4d4d4",
  },
});

const fitAddon = new window.FitAddon.FitAddon();
term.loadAddon(fitAddon);
term.open(document.getElementById("terminal"));
fitAddon.fit();

const api = window.terminalApi;

// Kick off the pty with the current terminal size.
api.start({ cols: term.cols, rows: term.rows });

api.onData((data) => term.write(data));
api.onExit((code) => {
  term.write(`\r\n\x1b[90m[codex exited with code ${code}]\x1b[0m\r\n`);
});

term.onData((data) => api.write(data));

function syncSize() {
  fitAddon.fit();
  api.resize({ cols: term.cols, rows: term.rows });
}

window.addEventListener("resize", syncSize);
// Re-fit once fonts/layout settle.
setTimeout(syncSize, 50);

term.focus();
