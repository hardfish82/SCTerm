import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { HostManager } from './host-manager'
import { ConnectionManager } from './connection-manager'
import { ConfigManager } from './config-manager'

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error)
})

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason)
})

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  try {
    mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      show: false,
      autoHideMenuBar: true,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: false,
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    mainWindow.on('ready-to-show', () => {
      mainWindow!.show()
      
      // 在开发模式下打开开发者工具
      if (is.dev) {
        mainWindow!.webContents.openDevTools()
      }
    })

    mainWindow.webContents.setWindowOpenHandler((details) => {
      shell.openExternal(details.url)
      return { action: 'deny' }
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
      mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
    }
  } catch (error) {
    console.error('Failed to create window:', error)
  }
}

app.whenReady().then(() => {
  console.log('Electron app is ready')
  try {
    electronApp.setAppUserModelId('com.scterm.app')
    console.log('App user model ID set')

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    // Initialize managers
    console.log('Initializing managers...')
    const configManager = new ConfigManager()
    const hostManager = new HostManager(configManager)
    const connectionManager = new ConnectionManager(hostManager)
    console.log('Managers initialized')

    // Setup IPC handlers
    setupIPCHandlers(hostManager, connectionManager, configManager)
    console.log('IPC handlers setup')

    // Forward events from connection manager to renderer
    connectionManager.on('connection:status', (data) => {
      if (mainWindow) {
        mainWindow.webContents.send('connection:status', data)
      }
    })

    connectionManager.on('terminal:data', (data) => {
      if (mainWindow) {
        mainWindow.webContents.send('terminal:data', data)
      }
    })

    connectionManager.on('terminal:ready', (data) => {
      if (mainWindow) {
        mainWindow.webContents.send('terminal:ready', data)
      }
    })

    console.log('Creating window...')
    createWindow()
    console.log('Window created')

    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  } catch (error) {
    console.error('Failed to initialize app:', error)
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

function setupIPCHandlers(
  hostManager: HostManager,
  connectionManager: ConnectionManager,
  configManager: ConfigManager
): void {
  // Host management
  ipcMain.handle('host:create', (_, hostConfig) => hostManager.createHost(hostConfig))
  ipcMain.handle('host:update', (_, hostConfig) => hostManager.updateHost(hostConfig))
  ipcMain.handle('host:delete', (_, hostId) => hostManager.deleteHost(hostId))
  ipcMain.handle('host:list', () => hostManager.listHosts())
  ipcMain.handle('host:get', (_, hostId) => hostManager.getHost(hostId))

  // Connection management
  ipcMain.handle('connection:create', (_, { hostId }) => connectionManager.createConnection(hostId))
  ipcMain.handle('connection:connect', (_, connectionId) => connectionManager.connect(connectionId))
  ipcMain.handle('connection:disconnect', (_, connectionId) => connectionManager.disconnect(connectionId))
  ipcMain.handle('connection:list', () => connectionManager.listConnections())
  ipcMain.handle('connection:get', (_, connectionId) => connectionManager.getConnection(connectionId))

  // Terminal communication
  ipcMain.handle('terminal:write', (_, { connectionId, data }) => connectionManager.writeToTerminal(connectionId, data))
  ipcMain.handle('terminal:resize', (_, { connectionId, cols, rows }) => connectionManager.resizeTerminal(connectionId, cols, rows))

  // Config management
  ipcMain.handle('config:get', () => configManager.getConfig())
  ipcMain.handle('config:update', (_, config) => configManager.updateConfig(config))
}