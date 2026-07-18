import { app, BrowserWindow, ipcMain } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Codex } from "../../../sdk/typescript/src/index";
import type { Thread } from "../../../sdk/typescript/src/index";
import type { ThreadEvent } from "../../../sdk/typescript/src/events";
import type {
  SandboxMode,
  ApprovalMode,
} from "../../../sdk/typescript/src/threadOptions";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SANDBOX_MODES: readonly SandboxMode[] = [
  "read-only",
  "workspace-write",
  "danger-full-access",
];
const APPROVAL_MODES: readonly ApprovalMode[] = [
  "never",
  "on-request",
  "on-failure",
  "untrusted",
];

function oneOf<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

// The Codex binary the SDK spawns under the hood (`codex exec --experimental-json`).
// Point CODEX_BIN at a local build, or at the bundled mock for an offline demo.
const CODEX_BIN = process.env.CODEX_BIN || undefined;
const WORKING_DIRECTORY = process.env.CODEX_CWD || process.cwd();
// Use example-specific env vars. Do NOT read CODEX_SANDBOX here: under Codex's
// own sandbox it is set to a marker (e.g. `seatbelt`) that is not a valid SDK
// sandbox mode, and the repo AGENTS.md forbids code tied to that variable.
const SANDBOX_MODE = oneOf(process.env.CODEX_GUI_SANDBOX, SANDBOX_MODES, "read-only");
const APPROVAL_POLICY = oneOf(process.env.CODEX_GUI_APPROVAL, APPROVAL_MODES, "never");

const codex = new Codex({
  codexPathOverride: CODEX_BIN,
  apiKey: process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY,
});

let thread: Thread | null = null;
let currentTurn: AbortController | null = null;

function getThread(): Thread {
  if (!thread) {
    thread = codex.startThread({
      workingDirectory: WORKING_DIRECTORY,
      sandboxMode: SANDBOX_MODE,
      approvalPolicy: APPROVAL_POLICY,
      skipGitRepoCheck: true,
    });
  }
  return thread;
}

function sendTo(event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) {
  const win = BrowserWindow.fromWebContents(event.sender);
  return (channel: string, payload: unknown) => {
    if (win && !win.isDestroyed()) {
      win.webContents.send(channel, payload);
    }
  };
}

// Register IPC handlers once, routing responses back to the calling window,
// so re-created windows (e.g. macOS re-activate) don't accumulate stale
// per-window listeners.
function registerIpc() {
  ipcMain.handle("chat:info", () => ({
    codexBin: CODEX_BIN ?? "(resolved from @openai/codex on PATH)",
    workingDirectory: WORKING_DIRECTORY,
    sandboxMode: SANDBOX_MODE,
    approvalPolicy: APPROVAL_POLICY,
    hasApiKey: Boolean(process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY),
  }));

  ipcMain.handle("chat:send", async (event, text: string) => {
    if (currentTurn) {
      throw new Error("A turn is already in progress");
    }
    const send = sendTo(event);
    const controller = new AbortController();
    currentTurn = controller;
    send("chat:turn-started", { threadId: getThread().id });
    try {
      const { events } = await getThread().runStreamed(text, {
        signal: controller.signal,
      });
      for await (const ev of events as AsyncGenerator<ThreadEvent>) {
        send("chat:event", ev);
      }
      send("chat:turn-ended", { ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      send("chat:turn-ended", { ok: false, error: message });
    } finally {
      currentTurn = null;
    }
  });

  ipcMain.on("chat:interrupt", () => {
    currentTurn?.abort();
  });

  ipcMain.on("chat:reset", (event) => {
    currentTurn?.abort();
    thread = null;
    sendTo(event)("chat:reset-done", {});
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 780,
    backgroundColor: "#0f1117",
    title: "Codex SDK GUI",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.loadFile(path.join(__dirname, "..", "index.html"));
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  currentTurn?.abort();
  if (process.platform !== "darwin") {
    app.quit();
  }
});
