import { app, shell, BrowserWindow, ipcMain, dialog, Menu } from 'electron'
import { readFile, writeFile } from 'fs/promises'
import os from 'os'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { HostManager } from './host-manager'
import { ConnectionManager } from './connection-manager'
import { ConfigManager } from './config-manager'

// GPU优化配置
function configureGPUOptimizations(): void {
  // 禁用硬件加速以减少能耗（可根据配置动态调整）
  const disableHardwareAcceleration = process.env.DISABLE_HARDWARE_ACCELERATION === 'true' || 
    process.argv.includes('--disable-hardware-acceleration')
  
  if (disableHardwareAcceleration) {
    console.log('禁用硬件加速以降低能耗')
    app.disableHardwareAcceleration()
  }
  
  // 优化GPU进程设置 - 更温和的策略
  app.commandLine.appendSwitch('disable-gpu-driver-bug-workarounds')
  app.commandLine.appendSwitch('disable-software-rasterizer')
  
  // 限制GPU内存使用
  app.commandLine.appendSwitch('max-active-webgl-contexts', '1')
  
  // 针对终端应用的优化
  // 1. 禁用动画合成器以减少GPU负载
  app.commandLine.appendSwitch('disable-threaded-animation')
  app.commandLine.appendSwitch('disable-threaded-scrolling')
  
  // 2. 降低渲染优先级
  app.commandLine.appendSwitch('force-dark-mode')
  app.commandLine.appendSwitch('disable-color-correct-rendering')
  
  // 3. 限制帧率（默认为60fps，降低到30fps可以显著减少能耗）
  app.commandLine.appendSwitch('max-fps', '30')
  
  console.log('GPU优化配置已应用（温和模式）')
}

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error)
})

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason)
})

let mainWindow: BrowserWindow | null = null

function applySystemPreferences(configManager: ConfigManager): void {
  const config = configManager.getConfig()

  if (process.platform === 'darwin' || process.platform === 'win32') {
    app.setLoginItemSettings({
      openAtLogin: config.startAtLogin
    })
  }
}

function createWindow(): void {
  try {
    // 根据平台选择图标
    // 使用 app.getAppPath() 获取应用根目录，这样无论在开发还是生产模式都能得到正确的路径
    const appRoot = app.getAppPath();
    
    // 统一路径处理：使用相对于应用根目录的路径
    let iconPath: string;
    if (process.platform === 'darwin') {
      iconPath = join(appRoot, 'resources/icon.icns');
    } else if (process.platform === 'win32') {
      iconPath = join(appRoot, 'resources/icon.ico');
    } else {
      iconPath = join(appRoot, 'resources/icon.png');
    }
    
    // 调试信息：输出图标路径和文件是否存在
    console.log(`平台: ${process.platform}`);
    console.log(`开发模式: ${is.dev}`);
    console.log(`应用路径(app.getAppPath()): ${appRoot}`);
    console.log(`图标路径: ${iconPath}`);
    console.log(`__dirname: ${__dirname}`);
    
    // 检查文件是否存在
    const fs = require('fs');
    const path = require('path');
    
    try {
      // 首先尝试使用相对路径
      const exists = fs.existsSync(iconPath);
      console.log(`图标文件存在(相对路径): ${exists}`);
      
      if (!exists) {
        // 如果相对路径不存在，尝试绝对路径
        const absolutePath = path.resolve(__dirname, '..', '..', 'resources', 
          process.platform === 'darwin' ? 'icon.icns' : 
          process.platform === 'win32' ? 'icon.ico' : 'icon.png');
        console.log(`尝试绝对路径: ${absolutePath}`);
        
        if (fs.existsSync(absolutePath)) {
          iconPath = absolutePath;
          console.log(`使用绝对路径图标: ${iconPath}`);
        } else {
          console.log(`警告: 图标文件不存在: ${iconPath}`);
          // 最后尝试使用项目根目录的resources
          const projectRoot = process.cwd();
          const projectIconPath = join(projectRoot, 'resources', 
            process.platform === 'darwin' ? 'icon.icns' : 
            process.platform === 'win32' ? 'icon.ico' : 'icon.png');
          
          if (fs.existsSync(projectIconPath)) {
            iconPath = projectIconPath;
            console.log(`使用项目根目录图标: ${iconPath}`);
          }
        }
      }
      
      // 输出最终选择的图标信息
      if (fs.existsSync(iconPath)) {
        const stats = fs.statSync(iconPath);
        console.log(`最终图标路径: ${iconPath}`);
        console.log(`图标文件大小: ${stats.size} 字节`);
      } else {
        console.log(`错误: 无法找到任何有效的图标文件`);
      }
    } catch (err) {
      console.log(`检查图标文件时出错: ${err}`);
    }
    
    mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      show: false,
      autoHideMenuBar: true,
      icon: iconPath,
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

// 配置GPU优化（必须在app.whenReady()之前调用）
configureGPUOptimizations()

app.whenReady().then(() => {
  console.log('Electron app is ready')
  try {
    electronApp.setAppUserModelId('com.scterm.app')
    console.log('App user model ID set')

    // 自定义菜单，移除 Cmd+W 关闭窗口快捷键
    const menuTemplate: Electron.MenuItemConstructorOptions[] = [
      ...(process.platform === 'darwin' ? [{
        label: app.name,
        submenu: [
          { role: 'about' as const },
          { type: 'separator' as const },
          { role: 'hide' as const },
          { role: 'hideOthers' as const },
          { role: 'unhide' as const },
          { type: 'separator' as const },
          { role: 'quit' as const }
        ]
      }] : []),
      {
        label: 'Edit',
        submenu: [
          { role: 'undo' as const },
          { role: 'redo' as const },
          { type: 'separator' as const },
          { role: 'cut' as const },
          { role: 'copy' as const },
          { role: 'paste' as const },
          { role: 'selectAll' as const }
        ]
      },
      {
        label: 'View',
        submenu: [
          { role: 'reload' as const },
          { role: 'forceReload' as const },
          { role: 'toggleDevTools' as const },
          { type: 'separator' as const },
          { role: 'resetZoom' as const },
          { role: 'zoomIn' as const },
          { role: 'zoomOut' as const },
          { type: 'separator' as const },
          { role: 'togglefullscreen' as const }
        ]
      },
      {
        label: 'Window',
        submenu: [
          { role: 'minimize' as const }
        ]
      }
    ]
    Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate))

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    // Initialize managers
    console.log('Initializing managers...')
    const configManager = new ConfigManager()
    const hostManager = new HostManager(configManager)
    const connectionManager = new ConnectionManager(hostManager)
    console.log('Managers initialized')

    applySystemPreferences(configManager)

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

    connectionManager.on('resource:metrics', (data) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('resource:metrics', data)
      }
    })

    connectionManager.on('transfer:progress', (data) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('transfer:progress', data)
      }
    })

    app.on('before-quit', () => {
      connectionManager.cleanup()
    })

    console.log('Creating window...')
    createWindow()
    console.log('Window created')
    
    // 设置窗口状态处理器
    setupWindowStateHandlers(connectionManager)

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

// 监听应用进入后台状态
function setupWindowStateHandlers(connectionManager: ConnectionManager): void {
  if (!mainWindow) return
  
  mainWindow.on('blur', () => {
    // 窗口失去焦点时暂停资源监控
    connectionManager.pauseResourceMonitoring()
  })
  
  mainWindow.on('focus', () => {
    // 窗口获得焦点时恢复资源监控
    connectionManager.resumeResourceMonitoring()
  })
  
  mainWindow.on('minimize', () => {
    // 窗口最小化时暂停资源监控
    connectionManager.pauseResourceMonitoring()
  })
  
  mainWindow.on('restore', () => {
    // 窗口恢复时恢复资源监控
    connectionManager.resumeResourceMonitoring()
  })
}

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
  ipcMain.handle('host:reorder', (_, orderedIds: string[]) => hostManager.reorderHosts(orderedIds))

  // Connection management
  ipcMain.handle('connection:create', (_, { hostId }) => connectionManager.createConnection(hostId))
  ipcMain.handle('connection:connect', (_, connectionId) => connectionManager.connect(connectionId))
  ipcMain.handle('connection:disconnect', (_, connectionId) => connectionManager.disconnect(connectionId))
  ipcMain.handle('connection:reconnect', (_, connectionId) => connectionManager.reconnect(connectionId))
  ipcMain.handle('connection:auto-reconnect', (_, { connectionId, maxRetries }) => 
    connectionManager.autoReconnect(connectionId, maxRetries))
  ipcMain.handle('connection:list', () => connectionManager.listConnections())
  ipcMain.handle('connection:get', (_, connectionId) => connectionManager.getConnection(connectionId))

  // Terminal communication
  ipcMain.handle('terminal:write', (_, { connectionId, data }) => connectionManager.writeToTerminal(connectionId, data))
  ipcMain.handle('terminal:resize', (_, { connectionId, cols, rows }) => connectionManager.resizeTerminal(connectionId, cols, rows))
  ipcMain.handle('terminal:exec-command', (_, { connectionId, command }) => connectionManager.execCommand(connectionId, command))

  // Config management
  ipcMain.handle('config:get', () => configManager.getConfig())
  ipcMain.handle('config:update', (_, config) => {
    configManager.updateConfig(config)

    if (Object.prototype.hasOwnProperty.call(config, 'startAtLogin')) {
      applySystemPreferences(configManager)
    }
  })
  ipcMain.handle('config:export', async () => {
    try {
      if (!mainWindow) {
        throw new Error('Main window not available')
      }

      const result = await dialog.showSaveDialog(mainWindow, {
        title: '导出配置',
        defaultPath: `scterm-config-${Date.now()}.json`,
        filters: [{ name: 'JSON Files', extensions: ['json'] }]
      })

      if (result.canceled || !result.filePath) {
        return { success: false, error: 'User canceled' }
      }

      await writeFile(result.filePath, JSON.stringify(configManager.getConfig(), null, 2), 'utf-8')

      return {
        success: true,
        filePath: result.filePath
      }
    } catch (error) {
      console.error('Failed to export config:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to export config'
      }
    }
  })
  ipcMain.handle('config:import', async () => {
    try {
      if (!mainWindow) {
        throw new Error('Main window not available')
      }

      const result = await dialog.showOpenDialog(mainWindow, {
        title: '导入配置',
        properties: ['openFile'],
        filters: [{ name: 'JSON Files', extensions: ['json'] }]
      })

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, error: 'User canceled' }
      }

      const filePath = result.filePaths[0]
      const fileContent = await readFile(filePath, 'utf-8')
      const parsedConfig = JSON.parse(fileContent)
      const config = configManager.importConfig(parsedConfig)
      applySystemPreferences(configManager)

      return {
        success: true,
        filePath,
        config
      }
    } catch (error) {
      console.error('Failed to import config:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to import config'
      }
    }
  })
  ipcMain.handle('config:reset', () => {
    try {
      configManager.resetToDefaults()
      applySystemPreferences(configManager)

      return {
        success: true,
        config: configManager.getConfig()
      }
    } catch (error) {
      console.error('Failed to reset config:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to reset config'
      }
    }
  })
  const REPO_URL = 'https://github.com/hardfish82/SCTerm'
  const RELEASES_URL = `${REPO_URL}/releases`
  const ISSUES_URL = `${REPO_URL}/issues/new`

  const compareSemver = (v1: string, v2: string): number => {
    const clean = (v: string) => v.replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0)
    const a = clean(v1)
    const b = clean(v2)
    const len = Math.max(a.length, b.length)
    for (let i = 0; i < len; i++) {
      const diff = (a[i] || 0) - (b[i] || 0)
      if (diff !== 0) return diff
    }
    return 0
  }

  ipcMain.handle('app:info', () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    osRelease: os.release(),
    electronVersion: process.versions.electron,
    nodeVersion: process.versions.node,
    repoUrl: REPO_URL,
    releasesUrl: RELEASES_URL,
    issuesUrl: ISSUES_URL
  }))

  ipcMain.handle('app:check-for-updates', async () => {
    const currentVersion = app.getVersion()
    const endpoints = [
      {
        api: 'https://api.github.com/repos/hardfish82/SCTerm/releases/latest',
        fallbackUrl: RELEASES_URL
      },
      {
        api: 'https://gitee.com/api/v5/repos/hardfish/SCTerm/releases/latest',
        fallbackUrl: 'https://gitee.com/hardfish/SCTerm/releases'
      }
    ]

    let lastError: string | null = null
    let sawNotFound = false

    for (const ep of endpoints) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 8000)
      try {
        const res = await fetch(ep.api, {
          headers: {
            Accept: 'application/json',
            'User-Agent': `SCTerm/${currentVersion}`
          },
          signal: controller.signal
        })
        clearTimeout(timer)

        if (res.status === 404) {
          sawNotFound = true
          continue
        }

        if (!res.ok) {
          lastError = `HTTP ${res.status}`
          continue
        }

        const data = (await res.json()) as {
          tag_name?: string
          html_url?: string
          body?: string
        }
        const latestVersion = (data.tag_name || '').replace(/^v/i, '') || currentVersion
        const hasUpdate = compareSemver(latestVersion, currentVersion) > 0
        return {
          success: true,
          hasUpdate,
          currentVersion,
          latestVersion,
          releaseUrl: data.html_url || ep.fallbackUrl,
          releaseNotes: data.body || ''
        }
      } catch (err) {
        clearTimeout(timer)
        lastError = err instanceof Error ? err.message : String(err)
      }
    }

    if (sawNotFound) {
      return {
        success: true,
        hasUpdate: false,
        currentVersion,
        latestVersion: currentVersion,
        releaseUrl: RELEASES_URL
      }
    }

    return {
      success: false,
      currentVersion,
      releaseUrl: RELEASES_URL,
      error: lastError || '无法连接到更新服务器'
    }
  })
  ipcMain.handle('app:open-external', async (_, { url }) => {
    await shell.openExternal(url)
    return { success: true }
  })

  // SFTP file management
  ipcMain.handle('sftp:has', (_, { connectionId }) => {
    console.log(`Checking SFTP support for connection ${connectionId}`)
    try {
      const hasSFTP = connectionManager.hasSFTP(connectionId)
      console.log(`Connection ${connectionId} SFTP support: ${hasSFTP}`)
      return hasSFTP
    } catch (error) {
      console.error(`Error checking SFTP support for connection ${connectionId}:`, error)
      return false
    }
  })

  ipcMain.handle('sftp:list', async (_, { connectionId, path }) => {
    console.log(`Listing directory for connection ${connectionId}, path: ${path || '.'}`)
    
    try {
      // 使用 connectionManager 的 listDirectory 方法
      const result = await connectionManager.listDirectory(connectionId, path || '.')
      console.log(`Found ${result.success ? result.files.length : 0} files in ${result.path}`)
      return result
    } catch (error) {
      console.error(`Failed to list directory for connection ${connectionId}:`, error)
      return {
        success: false,
        path: path || '.',
        files: [],
        error: error instanceof Error ? error.message : 'Failed to list directory'
      }
    }
  })

  ipcMain.handle('sftp:stats', async (_, { connectionId, path }) => {
    try {
      const stats = await connectionManager.getFileStats(connectionId, path)
      return { success: true, stats }
    } catch (error) {
      console.error(`Failed to get file stats for connection ${connectionId}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get file stats'
      }
    }
  })

  ipcMain.handle('sftp:upload', async (_, { connectionId, localPath, remotePath }) => {
    console.log(`Uploading file for connection ${connectionId}, local: ${localPath}, remote: ${remotePath}`)
    try {
      const result = await connectionManager.uploadFile(connectionId, localPath, remotePath)
      return result
    } catch (error) {
      console.error(`Failed to upload file: ${localPath} → ${remotePath}`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Upload failed'
      }
    }
  })

  ipcMain.handle('sftp:download', async (_, { connectionId, remotePath, localPath }) => {
    console.log(`Downloading file for connection ${connectionId}, remote: ${remotePath}, local: ${localPath}`)
    try {
      const result = await connectionManager.downloadFile(connectionId, remotePath, localPath)
      return result
    } catch (error) {
      console.error(`Failed to download file: ${remotePath} → ${localPath}`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Download failed'
      }
    }
  })

  ipcMain.handle('sftp:delete', async (_, { connectionId, path }) => {
    console.log(`Deleting file for connection ${connectionId}, path: ${path}`)
    try {
      const result = await connectionManager.deleteFile(connectionId, path)
      return result
    } catch (error) {
      console.error(`Failed to delete file: ${path}`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Delete failed'
      }
    }
  })

  ipcMain.handle('sftp:rename', async (_, { connectionId, oldPath, newPath }) => {
    console.log(`Renaming file for connection ${connectionId}, old: ${oldPath}, new: ${newPath}`)
    try {
      const result = await connectionManager.renameFile(connectionId, oldPath, newPath)
      return result
    } catch (error) {
      console.error(`Failed to rename file: ${oldPath} → ${newPath}`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Rename failed'
      }
    }
  })

  ipcMain.handle('sftp:mkdir', async (_, { connectionId, path }) => {
    console.log(`Creating directory for connection ${connectionId}, path: ${path}`)
    try {
      const result = await connectionManager.createDirectory(connectionId, path)
      return result
    } catch (error) {
      console.error(`Failed to create directory: ${path}`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Create directory failed'
      }
    }
  })

  ipcMain.handle('sftp:rmdir', async (_, { connectionId, path }) => {
    console.log(`Removing directory for connection ${connectionId}, path: ${path}`)
    try {
      const result = await connectionManager.removeDirectory(connectionId, path)
      return result
    } catch (error) {
      console.error(`Failed to remove directory: ${path}`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Remove directory failed'
      }
    }
  })

  // Working directory management
  ipcMain.handle('pwd:get', async (_, { connectionId }) => {
    console.log(`Getting working directory for connection ${connectionId}`)
    try {
      const result = await connectionManager.getWorkingDirectory(connectionId)
      console.log(`Working directory for ${connectionId}: ${result.success ? result.path : 'error'}`)
      return result
    } catch (error) {
      console.error(`Failed to get working directory for connection ${connectionId}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get working directory'
      }
    }
  })

  // 文件对话框
  ipcMain.handle('dialog:open-file', async () => {
    try {
      if (!mainWindow) {
        throw new Error('Main window not available')
      }
      
      const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openFile'],
        title: '选择要上传的文件'
      })
      
      if (result.canceled) {
        return { success: false, error: 'User canceled' }
      }
      
      const filePath = result.filePaths[0]
      const fs = require('fs')
      const pathMod = require('path')
      let fileSize = 0
      try {
        fileSize = fs.statSync(filePath).size
      } catch {
        // ignore stat errors
      }

      return { 
        success: true, 
        filePath,
        fileName: pathMod.basename(filePath),
        fileSize
      }
    } catch (error) {
      console.error('Error opening file dialog:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to open file dialog'
      }
    }
  })

  ipcMain.handle('dialog:save-file', async (_, { defaultPath }) => {
    try {
      if (!mainWindow) {
        throw new Error('Main window not available')
      }
      
      const result = await dialog.showSaveDialog(mainWindow, {
        title: '选择保存位置',
        defaultPath: defaultPath || 'download.txt'
      })
      
      if (result.canceled) {
        return { success: false, error: 'User canceled' }
      }
      
      return { 
        success: true, 
        filePath: result.filePath
      }
    } catch (error) {
      console.error('Error opening save dialog:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to open save dialog'
      }
    }
  })

  ipcMain.handle('dialog:read-key-file', async () => {
    try {
      if (!mainWindow) {
        throw new Error('Main window not available')
      }

      const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openFile', 'showHiddenFiles'],
        title: '选择 SSH 私钥文件'
      })

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, error: 'User canceled' }
      }

      const filePath = result.filePaths[0]
      const content = await readFile(filePath, 'utf-8')
      return {
        success: true,
        filePath,
        content
      }
    } catch (error) {
      console.error('Error reading key file:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to read key file'
      }
    }
  })
}
