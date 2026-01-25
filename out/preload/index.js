"use strict";
const electron = require("electron");
const electronAPI = {
  // Host management
  createHost: (hostConfig) => electron.ipcRenderer.invoke("host:create", hostConfig),
  updateHost: (hostConfig) => electron.ipcRenderer.invoke("host:update", hostConfig),
  deleteHost: (hostId) => electron.ipcRenderer.invoke("host:delete", hostId),
  listHosts: () => electron.ipcRenderer.invoke("host:list"),
  getHost: (hostId) => electron.ipcRenderer.invoke("host:get", hostId),
  // Connection management
  createConnection: (params) => electron.ipcRenderer.invoke("connection:create", params),
  connect: (connectionId) => electron.ipcRenderer.invoke("connection:connect", connectionId),
  disconnect: (connectionId) => electron.ipcRenderer.invoke("connection:disconnect", connectionId),
  listConnections: () => electron.ipcRenderer.invoke("connection:list"),
  getConnection: (connectionId) => electron.ipcRenderer.invoke("connection:get", connectionId),
  // Terminal communication
  writeToTerminal: (params) => electron.ipcRenderer.invoke("terminal:write", params),
  resizeTerminal: (params) => electron.ipcRenderer.invoke("terminal:resize", params),
  // Config management
  getConfig: () => electron.ipcRenderer.invoke("config:get"),
  updateConfig: (config) => electron.ipcRenderer.invoke("config:update", config),
  // Events
  onConnectionStatus: (callback) => {
    const handler = (_, data) => callback(data);
    electron.ipcRenderer.on("connection:status", handler);
    return () => electron.ipcRenderer.removeListener("connection:status", handler);
  },
  onTerminalData: (callback) => {
    const handler = (_, data) => callback(data);
    electron.ipcRenderer.on("terminal:data", handler);
    return () => electron.ipcRenderer.removeListener("terminal:data", handler);
  },
  onTerminalReady: (callback) => {
    const handler = (_, data) => callback(data);
    electron.ipcRenderer.on("terminal:ready", handler);
    return () => electron.ipcRenderer.removeListener("terminal:ready", handler);
  }
};
electron.contextBridge.exposeInMainWorld("electronAPI", electronAPI);
