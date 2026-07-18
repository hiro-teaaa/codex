import { contextBridge, ipcRenderer } from "electron";
import type { ThreadEvent } from "../../../sdk/typescript/src/events";

export type SessionInfo = {
  codexBin: string;
  workingDirectory: string;
  sandboxMode: string;
  approvalPolicy: string;
  hasApiKey: boolean;
};

export type TurnEnded = { ok: boolean; error?: string };

contextBridge.exposeInMainWorld("codexApi", {
  info: (): Promise<SessionInfo> => ipcRenderer.invoke("chat:info"),
  send: (text: string): Promise<void> => ipcRenderer.invoke("chat:send", text),
  interrupt: (): void => ipcRenderer.send("chat:interrupt"),
  reset: (): void => ipcRenderer.send("chat:reset"),
  onEvent: (cb: (ev: ThreadEvent) => void) =>
    ipcRenderer.on("chat:event", (_e, ev: ThreadEvent) => cb(ev)),
  onTurnStarted: (cb: (p: { threadId: string | null }) => void) =>
    ipcRenderer.on("chat:turn-started", (_e, p) => cb(p)),
  onTurnEnded: (cb: (p: TurnEnded) => void) =>
    ipcRenderer.on("chat:turn-ended", (_e, p) => cb(p)),
  onResetDone: (cb: () => void) =>
    ipcRenderer.on("chat:reset-done", () => cb()),
});
