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
  
  // Config management
  getConfig: () => ipcRenderer.invoke('config:get'),
  
  updateConfig: (config: IPCChannels['config:update']) => 
    ipcRenderer.invoke('config:update', config),
  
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
  }
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)

export type ElectronAPI = typeof electronAPI