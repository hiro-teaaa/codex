"use strict";

const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
const os = require("node:os");
const pty = require("@homebridge/node-pty-prebuilt-multiarch");

// The command used to launch the Codex TUI inside the pseudo terminal.
// Override with the CODEX_BIN environment variable (e.g. an absolute path to a
// locally built `codex` binary). Falls back to the login shell when the codex
// binary is not requested, which is handy for testing the terminal plumbing.
const CODEX_BIN = process.env.CODEX_BIN || "codex";
const CODEX_ARGS = process.env.CODEX_ARGS
  ? process.env.CODEX_ARGS.split(" ").filter(Boolean)
  : [];

function defaultShell() {
  if (process.platform === "win32") {
    return process.env.COMSPEC || "powershell.exe";
  }
  return process.env.SHELL || "bash";
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    backgroundColor: "#1e1e1e",
    title: "Codex TUI",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  let ptyProcess = null;

  ipcMain.on("terminal:start", (_event, size) => {
    if (ptyProcess) {
      return;
    }

    const cols = size?.cols ?? 80;
    const rows = size?.rows ?? 24;

    ptyProcess = pty.spawn(CODEX_BIN, CODEX_ARGS, {
      name: "xterm-256color",
      cols,
      rows,
      cwd: process.env.CODEX_CWD || os.homedir(),
      env: {
        ...process.env,
        TERM: "xterm-256color",
        COLORTERM: "truecolor",
      },
    });

    ptyProcess.onData((data) => {
      if (!win.isDestroyed()) {
        win.webContents.send("terminal:data", data);
      }
    });

    ptyProcess.onExit(({ exitCode }) => {
      if (!win.isDestroyed()) {
        win.webContents.send("terminal:exit", exitCode);
      }
      ptyProcess = null;
    });
  });

  ipcMain.on("terminal:input", (_event, data) => {
    ptyProcess?.write(data);
  });

  ipcMain.on("terminal:resize", (_event, size) => {
    if (ptyProcess && size?.cols && size?.rows) {
      try {
        ptyProcess.resize(size.cols, size.rows);
      } catch {
        // Ignore transient resize errors while the pane is being laid out.
      }
    }
  });

  win.on("closed", () => {
    ptyProcess?.kill();
    ptyProcess = null;
  });

  win.loadFile(path.join(__dirname, "renderer", "index.html"));
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// Expose the resolved shell for the renderer's optional debug banner.
ipcMain.handle("terminal:info", () => ({
  bin: CODEX_BIN,
  args: CODEX_ARGS,
  fallbackShell: defaultShell(),
}));
