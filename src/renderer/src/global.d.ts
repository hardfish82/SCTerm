// Global TypeScript declarations for CleanTerm

declare global {
  interface Window {
    electronAPI: {
      // Host management
      createHost: (hostConfig: any) => Promise<any>
      updateHost: (hostConfig: any) => Promise<any>
      deleteHost: (hostId: string) => Promise<void>
      listHosts: () => Promise<any[]>
      getHost: (hostId: string) => Promise<any>
      
      // Connection management
      createConnection: (params: any) => Promise<any>
      connect: (connectionId: string) => Promise<any>
      disconnect: (connectionId: string) => Promise<void>
      reconnect: (connectionId: string) => Promise<any>
      listConnections: () => Promise<any[]>
      getConnection: (connectionId: string) => Promise<any>
      
      // Terminal communication
      writeToTerminal: (params: any) => Promise<void>
      resizeTerminal: (params: any) => Promise<void>
      
      // Config management
      getConfig: () => Promise<any>
      updateConfig: (config: any) => Promise<void>
      
      // Events
      onConnectionStatus: (callback: (data: any) => void) => () => void
      onTerminalData: (callback: (data: any) => void) => () => void
      onTerminalReady: (callback: (data: any) => void) => () => void
      onResourceMetrics: (callback: (data: any) => void) => () => void
      
      // File dialogs
      openFileDialog: () => Promise<any>
      saveFileDialog: (defaultPath?: string) => Promise<any>
      
      // SFTP file management
      listDirectory: (params: any) => Promise<any>
      getFileStats: (params: any) => Promise<any>
      uploadFile: (params: any) => Promise<any>
      downloadFile: (params: any) => Promise<any>
      deleteFile: (params: any) => Promise<any>
      renameFile: (params: any) => Promise<any>
      createDirectory: (params: any) => Promise<any>
      removeDirectory: (params: any) => Promise<any>
      hasSFTP: (connectionId: string) => Promise<boolean>
      
      // Working directory management
      getWorkingDirectory: (connectionId: string) => Promise<any>
    }
  }
}

export {}
