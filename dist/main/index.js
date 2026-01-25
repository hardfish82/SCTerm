"use strict";
const electron = require("electron");
const path = require("path");
const uuid = require("uuid");
const ssh2 = require("ssh2");
const events = require("events");
const Store = require("electron-store");
const is = {
  dev: !electron.app.isPackaged
};
const platform = {
  isWindows: process.platform === "win32",
  isMacOS: process.platform === "darwin",
  isLinux: process.platform === "linux"
};
const electronApp = {
  setAppUserModelId(id) {
    if (platform.isWindows)
      electron.app.setAppUserModelId(is.dev ? process.execPath : id);
  },
  setAutoLaunch(auto) {
    if (platform.isLinux)
      return false;
    const isOpenAtLogin = () => {
      return electron.app.getLoginItemSettings().openAtLogin;
    };
    if (isOpenAtLogin() !== auto) {
      electron.app.setLoginItemSettings({ openAtLogin: auto });
      return isOpenAtLogin() === auto;
    } else {
      return true;
    }
  },
  skipProxy() {
    return electron.session.defaultSession.setProxy({ mode: "direct" });
  }
};
const optimizer = {
  watchWindowShortcuts(window, shortcutOptions) {
    if (!window)
      return;
    const { webContents } = window;
    const { escToCloseWindow = false, zoom = false } = shortcutOptions || {};
    webContents.on("before-input-event", (event, input) => {
      if (input.type === "keyDown") {
        if (!is.dev) {
          if (input.code === "KeyR" && (input.control || input.meta))
            event.preventDefault();
          if (input.code === "KeyI" && (input.alt && input.meta || input.control && input.shift)) {
            event.preventDefault();
          }
        } else {
          if (input.code === "F12") {
            if (webContents.isDevToolsOpened()) {
              webContents.closeDevTools();
            } else {
              webContents.openDevTools({ mode: "undocked" });
              console.log("Open dev tool...");
            }
          }
        }
        if (escToCloseWindow) {
          if (input.code === "Escape" && input.key !== "Process") {
            window.close();
            event.preventDefault();
          }
        }
        if (!zoom) {
          if (input.code === "Minus" && (input.control || input.meta))
            event.preventDefault();
          if (input.code === "Equal" && input.shift && (input.control || input.meta))
            event.preventDefault();
        }
      }
    });
  },
  registerFramelessWindowIpc() {
    electron.ipcMain.on("win:invoke", (event, action) => {
      const win = electron.BrowserWindow.fromWebContents(event.sender);
      if (win) {
        if (action === "show") {
          win.show();
        } else if (action === "showInactive") {
          win.showInactive();
        } else if (action === "min") {
          win.minimize();
        } else if (action === "max") {
          const isMaximized = win.isMaximized();
          if (isMaximized) {
            win.unmaximize();
          } else {
            win.maximize();
          }
        } else if (action === "close") {
          win.close();
        }
      }
    });
  }
};
class HostManager {
  constructor(configManager) {
    this.configManager = configManager;
  }
  createHost(hostConfig) {
    const config = this.configManager.getConfig();
    const now = Date.now();
    const newHost = {
      ...hostConfig,
      id: uuid.v4(),
      tags: hostConfig.tags || [],
      createdAt: now,
      updatedAt: now
    };
    config.hosts.push(newHost);
    this.configManager.updateConfig({ hosts: config.hosts });
    return newHost;
  }
  updateHost(hostConfig) {
    const config = this.configManager.getConfig();
    const index = config.hosts.findIndex((h) => h.id === hostConfig.id);
    if (index === -1) {
      throw new Error(`Host with id ${hostConfig.id} not found`);
    }
    const updatedHost = {
      ...hostConfig,
      updatedAt: Date.now()
    };
    config.hosts[index] = updatedHost;
    this.configManager.updateConfig({ hosts: config.hosts });
    return updatedHost;
  }
  deleteHost(hostId) {
    const config = this.configManager.getConfig();
    const initialLength = config.hosts.length;
    config.hosts = config.hosts.filter((h) => h.id !== hostId);
    this.configManager.updateConfig({ hosts: config.hosts });
    return config.hosts.length < initialLength;
  }
  listHosts() {
    return this.configManager.getConfig().hosts;
  }
  getHost(hostId) {
    return this.configManager.getConfig().hosts.find((h) => h.id === hostId) || null;
  }
  getHostsByGroup(group) {
    return this.configManager.getConfig().hosts.filter((h) => h.group === group);
  }
  searchHosts(query) {
    const lowerQuery = query.toLowerCase();
    return this.configManager.getConfig().hosts.filter(
      (host) => host.name.toLowerCase().includes(lowerQuery) || host.host.toLowerCase().includes(lowerQuery) || host.username.toLowerCase().includes(lowerQuery) || host.tags.some((tag) => tag.toLowerCase().includes(lowerQuery))
    );
  }
}
class ConnectionManager extends events.EventEmitter {
  constructor(hostManager) {
    super();
    this.hostManager = hostManager;
  }
  connections = /* @__PURE__ */ new Map();
  sshClients = /* @__PURE__ */ new Map();
  streams = /* @__PURE__ */ new Map();
  createConnection(hostId) {
    const host = this.hostManager.getHost(hostId);
    if (!host) {
      throw new Error(`Host with id ${hostId} not found`);
    }
    const connectionId = uuid.v4();
    const now = Date.now();
    const connection = {
      id: connectionId,
      hostId,
      status: "disconnected",
      createdAt: now
    };
    this.connections.set(connectionId, connection);
    return connection;
  }
  async connect(connectionId) {
    const connection = this.connections.get(connectionId);
    if (!connection) {
      throw new Error(`Connection with id ${connectionId} not found`);
    }
    const host = this.hostManager.getHost(connection.hostId);
    if (!host) {
      throw new Error(`Host with id ${connection.hostId} not found`);
    }
    connection.status = "connecting";
    this.connections.set(connectionId, connection);
    this.emit("connection:status", { connectionId, status: "connecting" });
    try {
      const sshClient = new ssh2.Client();
      this.sshClients.set(connectionId, sshClient);
      const connectionOptions = {
        host: host.host,
        port: host.port,
        username: host.username,
        readyTimeout: 3e4,
        keepaliveInterval: 6e4,
        keepaliveCountMax: 3
      };
      if (host.password) {
        connectionOptions.password = host.password;
      }
      if (host.privateKey) {
        connectionOptions.privateKey = Buffer.from(host.privateKey);
        if (host.passphrase) {
          connectionOptions.passphrase = host.passphrase;
        }
      }
      await new Promise((resolve, reject) => {
        sshClient.on("ready", () => {
          sshClient.shell({ term: "xterm-256color" }, (err, stream) => {
            if (err) {
              reject(err);
              return;
            }
            this.streams.set(connectionId, stream);
            connection.status = "connected";
            connection.connectedAt = Date.now();
            this.connections.set(connectionId, connection);
            stream.on("data", (data) => {
              this.emit("terminal:data", {
                connectionId,
                data: {
                  data: data.toString(),
                  type: "stdout"
                }
              });
            });
            stream.on("close", () => {
              connection.status = "disconnected";
              connection.disconnectedAt = Date.now();
              this.connections.set(connectionId, connection);
              this.emit("connection:status", { connectionId, status: "disconnected" });
            });
            stream.stderr.on("data", (data) => {
              this.emit("terminal:data", {
                connectionId,
                data: {
                  data: data.toString(),
                  type: "stderr"
                }
              });
            });
            this.emit("connection:status", { connectionId, status: "connected" });
            resolve();
          });
        });
        sshClient.on("error", (err) => {
          connection.status = "error";
          connection.error = err.message;
          this.connections.set(connectionId, connection);
          this.emit("connection:status", { connectionId, status: "error", error: err.message });
          reject(err);
        });
        sshClient.connect(connectionOptions);
      });
    } catch (error) {
      connection.status = "error";
      connection.error = error instanceof Error ? error.message : "Unknown error";
      this.connections.set(connectionId, connection);
      this.emit("connection:status", { connectionId, status: "error", error: connection.error });
      throw error;
    }
  }
  disconnect(connectionId) {
    const sshClient = this.sshClients.get(connectionId);
    if (sshClient) {
      sshClient.end();
      this.sshClients.delete(connectionId);
    }
    const stream = this.streams.get(connectionId);
    if (stream) {
      stream.end();
      this.streams.delete(connectionId);
    }
    const connection = this.connections.get(connectionId);
    if (connection) {
      connection.status = "disconnected";
      connection.disconnectedAt = Date.now();
      this.connections.set(connectionId, connection);
      this.emit("connection:status", { connectionId, status: "disconnected" });
    }
  }
  writeToTerminal(connectionId, data) {
    const stream = this.streams.get(connectionId);
    if (stream) {
      stream.write(data);
    }
  }
  resizeTerminal(connectionId, cols, rows) {
    const stream = this.streams.get(connectionId);
    if (stream) {
      stream.setWindow(rows, cols);
    }
  }
  listConnections() {
    return Array.from(this.connections.values());
  }
  getConnection(connectionId) {
    return this.connections.get(connectionId) || null;
  }
  getActiveConnections() {
    return Array.from(this.connections.values()).filter(
      (conn) => conn.status === "connected" || conn.status === "connecting"
    );
  }
  cleanup() {
    for (const [connectionId] of this.sshClients) {
      this.disconnect(connectionId);
    }
    this.sshClients.clear();
    this.streams.clear();
    this.connections.clear();
  }
}
const DEFAULT_TERMINAL_THEME = {
  name: "Default",
  foreground: "#ffffff",
  background: "#1e1e1e",
  cursor: "#ffffff",
  selection: "#264f78",
  black: "#000000",
  red: "#cd3131",
  green: "#0dbc79",
  yellow: "#e5e510",
  blue: "#2472c8",
  magenta: "#bc3fbc",
  cyan: "#11a8cd",
  white: "#e5e5e5",
  brightBlack: "#666666",
  brightRed: "#f14c4c",
  brightGreen: "#23d18b",
  brightYellow: "#f5f543",
  brightBlue: "#3b8eea",
  brightMagenta: "#d670d6",
  brightCyan: "#29b8db",
  brightWhite: "#ffffff"
};
const DEFAULT_TERMINAL_CONFIG = {
  fontSize: 14,
  fontFamily: 'Menlo, Monaco, "Courier New", monospace',
  theme: DEFAULT_TERMINAL_THEME,
  cursorStyle: "block",
  cursorBlink: true,
  scrollback: 1e4
};
const DEFAULT_SHORTCUTS = [
  {
    id: "new-connection",
    name: "New Connection",
    key: "CmdOrCtrl+N",
    command: "connection:new",
    description: "Create a new SSH connection"
  },
  {
    id: "close-tab",
    name: "Close Tab",
    key: "CmdOrCtrl+W",
    command: "tab:close",
    description: "Close current terminal tab"
  },
  {
    id: "next-tab",
    name: "Next Tab",
    key: "CmdOrCtrl+Tab",
    command: "tab:next",
    description: "Switch to next terminal tab"
  },
  {
    id: "prev-tab",
    name: "Previous Tab",
    key: "CmdOrCtrl+Shift+Tab",
    command: "tab:previous",
    description: "Switch to previous terminal tab"
  },
  {
    id: "copy",
    name: "Copy",
    key: "CmdOrCtrl+C",
    command: "terminal:copy",
    description: "Copy selected text from terminal"
  },
  {
    id: "paste",
    name: "Paste",
    key: "CmdOrCtrl+V",
    command: "terminal:paste",
    description: "Paste text into terminal"
  },
  {
    id: "clear",
    name: "Clear Terminal",
    key: "CmdOrCtrl+K",
    command: "terminal:clear",
    description: "Clear terminal screen"
  },
  {
    id: "find",
    name: "Find",
    key: "CmdOrCtrl+F",
    command: "terminal:find",
    description: "Search in terminal output"
  }
];
const DEFAULT_CONFIG = {
  hosts: [],
  terminal: DEFAULT_TERMINAL_CONFIG,
  shortcuts: DEFAULT_SHORTCUTS,
  recentConnections: [],
  language: "zh-CN"
};
class ConfigManager {
  store;
  constructor() {
    this.store = new Store({
      defaults: DEFAULT_CONFIG,
      encryptionKey: "scterm-config-encryption-key"
    });
  }
  getConfig() {
    return this.store.store;
  }
  updateConfig(config) {
    const currentConfig = this.getConfig();
    const updatedConfig = { ...currentConfig, ...config };
    Promise.resolve().then(() => {
      this.store.set(updatedConfig);
    }).catch((error) => {
      console.error("Failed to save config:", error);
    });
  }
  getTerminalConfig() {
    return this.getConfig().terminal;
  }
  updateTerminalConfig(config) {
    const currentConfig = this.getConfig();
    const updatedTerminalConfig = { ...currentConfig.terminal, ...config };
    this.updateConfig({ terminal: updatedTerminalConfig });
  }
  getShortcuts() {
    return this.getConfig().shortcuts;
  }
  updateShortcuts(shortcuts) {
    this.updateConfig({ shortcuts });
  }
  addRecentConnection(hostId) {
    const config = this.getConfig();
    const recent = config.recentConnections.filter((id) => id !== hostId);
    recent.unshift(hostId);
    if (recent.length > 10) {
      recent.pop();
    }
    this.updateConfig({ recentConnections: recent });
  }
  getRecentConnections() {
    return this.getConfig().recentConnections;
  }
  clearRecentConnections() {
    this.updateConfig({ recentConnections: [] });
  }
  getLanguage() {
    return this.getConfig().language;
  }
  updateLanguage(language) {
    this.updateConfig({ language });
  }
  resetToDefaults() {
    this.store.clear();
    this.store.set(DEFAULT_CONFIG);
  }
}
process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception:", error);
});
process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
});
let mainWindow = null;
function createWindow() {
  try {
    mainWindow = new electron.BrowserWindow({
      width: 1200,
      height: 800,
      show: false,
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, "../preload/index.js"),
        sandbox: false,
        contextIsolation: true,
        nodeIntegration: false
      }
    });
    mainWindow.on("ready-to-show", () => {
      mainWindow.show();
      if (is.dev) {
        mainWindow.webContents.openDevTools();
      }
    });
    mainWindow.webContents.setWindowOpenHandler((details) => {
      electron.shell.openExternal(details.url);
      return { action: "deny" };
    });
    if (is.dev && process.env["ELECTRON_RENDERER_URL"]) {
      mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
    } else {
      mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
    }
  } catch (error) {
    console.error("Failed to create window:", error);
  }
}
electron.app.whenReady().then(() => {
  console.log("Electron app is ready");
  try {
    electronApp.setAppUserModelId("com.scterm.app");
    console.log("App user model ID set");
    electron.app.on("browser-window-created", (_, window) => {
      optimizer.watchWindowShortcuts(window);
    });
    console.log("Initializing managers...");
    const configManager = new ConfigManager();
    const hostManager = new HostManager(configManager);
    const connectionManager = new ConnectionManager(hostManager);
    console.log("Managers initialized");
    setupIPCHandlers(hostManager, connectionManager, configManager);
    console.log("IPC handlers setup");
    connectionManager.on("connection:status", (data) => {
      if (mainWindow) {
        mainWindow.webContents.send("connection:status", data);
      }
    });
    connectionManager.on("terminal:data", (data) => {
      if (mainWindow) {
        mainWindow.webContents.send("terminal:data", data);
      }
    });
    connectionManager.on("terminal:ready", (data) => {
      if (mainWindow) {
        mainWindow.webContents.send("terminal:ready", data);
      }
    });
    console.log("Creating window...");
    createWindow();
    console.log("Window created");
    electron.app.on("activate", function() {
      if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  } catch (error) {
    console.error("Failed to initialize app:", error);
  }
});
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    electron.app.quit();
  }
});
function setupIPCHandlers(hostManager, connectionManager, configManager) {
  electron.ipcMain.handle("host:create", (_, hostConfig) => hostManager.createHost(hostConfig));
  electron.ipcMain.handle("host:update", (_, hostConfig) => hostManager.updateHost(hostConfig));
  electron.ipcMain.handle("host:delete", (_, hostId) => hostManager.deleteHost(hostId));
  electron.ipcMain.handle("host:list", () => hostManager.listHosts());
  electron.ipcMain.handle("host:get", (_, hostId) => hostManager.getHost(hostId));
  electron.ipcMain.handle("connection:create", (_, { hostId }) => connectionManager.createConnection(hostId));
  electron.ipcMain.handle("connection:connect", (_, connectionId) => connectionManager.connect(connectionId));
  electron.ipcMain.handle("connection:disconnect", (_, connectionId) => connectionManager.disconnect(connectionId));
  electron.ipcMain.handle("connection:list", () => connectionManager.listConnections());
  electron.ipcMain.handle("connection:get", (_, connectionId) => connectionManager.getConnection(connectionId));
  electron.ipcMain.handle("terminal:write", (_, { connectionId, data }) => connectionManager.writeToTerminal(connectionId, data));
  electron.ipcMain.handle("terminal:resize", (_, { connectionId, cols, rows }) => connectionManager.resizeTerminal(connectionId, cols, rows));
  electron.ipcMain.handle("config:get", () => configManager.getConfig());
  electron.ipcMain.handle("config:update", (_, config) => configManager.updateConfig(config));
}
