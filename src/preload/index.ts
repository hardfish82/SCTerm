import { contextBridge, ipcRenderer } from 'electron'
import { IPCChannels } from '../shared/types'

const electronAPI = {
  // Host management
  createHost: (hostConfig: IPCChannels['host:create']) => 
    ipcRenderer.invoke('host:create', hostConfig),
  
  updateHost: (hostConfig: IPCChannels['host:update']) => 
    ipcRenderer.invoke('host:update', hostConfig),
  
  deleteHost: (hostId: IPCChannels['host:delete']) => 
    ipcRenderer.invoke('host:delete', hostId),
  
  listHosts: () => ipcRenderer.invoke('host:list'),
  
  getHost: (hostId: IPCChannels['host:get']) => 
    ipcRenderer.invoke('host:get', hostId),

  reorderHosts: (orderedIds: IPCChannels['host:reorder']) =>
    ipcRenderer.invoke('host:reorder', orderedIds),
  
  // Connection management
  createConnection: (params: IPCChannels['connection:create']) => 
    ipcRenderer.invoke('connection:create', params),
  
  connect: (connectionId: IPCChannels['connection:connect']) => 
    ipcRenderer.invoke('connection:connect', connectionId),
  
  disconnect: (connectionId: IPCChannels['connection:disconnect']) => 
    ipcRenderer.invoke('connection:disconnect', connectionId),
  
  reconnect: (connectionId: string) => 
    ipcRenderer.invoke('connection:reconnect', connectionId),
  
  listConnections: () => ipcRenderer.invoke('connection:list'),
  
  getConnection: (connectionId: IPCChannels['connection:get']) => 
    ipcRenderer.invoke('connection:get', connectionId),
  
  // Terminal communication
  writeToTerminal: (params: IPCChannels['terminal:write']) => 
    ipcRenderer.invoke('terminal:write', params),
  
  resizeTerminal: (params: IPCChannels['terminal:resize']) => 
    ipcRenderer.invoke('terminal:resize', params),

  execCommand: (params: { connectionId: string; command: string }) =>
    ipcRenderer.invoke('terminal:exec-command', params),
  
  // Config management
  getConfig: () => ipcRenderer.invoke('config:get'),
  
  updateConfig: (config: IPCChannels['config:update']) => 
    ipcRenderer.invoke('config:update', config),

  exportConfig: () => ipcRenderer.invoke('config:export'),

  importConfig: () => ipcRenderer.invoke('config:import'),

  resetConfig: () => ipcRenderer.invoke('config:reset'),

  getAppInfo: () => ipcRenderer.invoke('app:info'),

  checkForUpdates: () => ipcRenderer.invoke('app:check-for-updates'),

  openExternal: (url: string) => ipcRenderer.invoke('app:open-external', { url }),
  
  // Events
  onConnectionStatus: (callback: (data: IPCChannels['connection:status']) => void) => {
    const handler = (_: unknown, data: IPCChannels['connection:status']) => callback(data)
    ipcRenderer.on('connection:status', handler)
    return () => ipcRenderer.removeListener('connection:status', handler)
  },
  
  onTerminalData: (callback: (data: IPCChannels['terminal:data']) => void) => {
    const handler = (_: unknown, data: IPCChannels['terminal:data']) => callback(data)
    ipcRenderer.on('terminal:data', handler)
    return () => ipcRenderer.removeListener('terminal:data', handler)
  },
  
  onTerminalReady: (callback: (data: IPCChannels['terminal:ready']) => void) => {
    const handler = (_: unknown, data: IPCChannels['terminal:ready']) => callback(data)
    ipcRenderer.on('terminal:ready', handler)
    return () => ipcRenderer.removeListener('terminal:ready', handler)
  },

  onResourceMetrics: (callback: (data: IPCChannels['resource:metrics']) => void) => {
    const handler = (_: unknown, data: IPCChannels['resource:metrics']) => callback(data)
    ipcRenderer.on('resource:metrics', handler)
    return () => ipcRenderer.removeListener('resource:metrics', handler)
  },

  onTransferProgress: (callback: (data: IPCChannels['transfer:progress']) => void) => {
    const handler = (_: unknown, data: IPCChannels['transfer:progress']) => callback(data)
    ipcRenderer.on('transfer:progress', handler)
    return () => {
      ipcRenderer.removeListener('transfer:progress', handler)
    }
  },

  // File dialogs
  openFileDialog: () => ipcRenderer.invoke('dialog:open-file'),
  saveFileDialog: (defaultPath?: string) => ipcRenderer.invoke('dialog:save-file', { defaultPath }),
  readKeyFileDialog: () => ipcRenderer.invoke('dialog:read-key-file'),

  // SFTP file management
  listDirectory: (params: IPCChannels['sftp:list']) => 
    ipcRenderer.invoke('sftp:list', params),
  
  getFileStats: (params: IPCChannels['sftp:stats']) => 
    ipcRenderer.invoke('sftp:stats', params),
  
  uploadFile: (params: IPCChannels['sftp:upload']) => 
    ipcRenderer.invoke('sftp:upload', params),
  
  downloadFile: (params: IPCChannels['sftp:download']) => 
    ipcRenderer.invoke('sftp:download', params),
  
  deleteFile: (params: IPCChannels['sftp:delete']) => 
    ipcRenderer.invoke('sftp:delete', params),
  
  renameFile: (params: IPCChannels['sftp:rename']) => 
    ipcRenderer.invoke('sftp:rename', params),
  
  createDirectory: (params: IPCChannels['sftp:mkdir']) => 
    ipcRenderer.invoke('sftp:mkdir', params),
  
  removeDirectory: (params: IPCChannels['sftp:rmdir']) => 
    ipcRenderer.invoke('sftp:rmdir', params),
  
  // 添加检查SFTP是否支持的API
  hasSFTP: (connectionId: string) => 
    ipcRenderer.invoke('sftp:has', { connectionId }),
  
  // Working directory management
  getWorkingDirectory: (connectionId: string) => 
    ipcRenderer.invoke('pwd:get', { connectionId })
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)

export type ElectronAPI = typeof electronAPI
