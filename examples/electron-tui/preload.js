"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("terminalApi", {
  start: (size) => ipcRenderer.send("terminal:start", size),
  write: (data) => ipcRenderer.send("terminal:input", data),
  resize: (size) => ipcRenderer.send("terminal:resize", size),
  onData: (callback) =>
    ipcRenderer.on("terminal:data", (_event, data) => callback(data)),
  onExit: (callback) =>
    ipcRenderer.on("terminal:exit", (_event, code) => callback(code)),
  info: () => ipcRenderer.invoke("terminal:info"),
});
