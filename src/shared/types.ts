export interface HostConfig {
  id: string
  name: string
  host: string
  port: number
  username: string
  password?: string
  privateKey?: string
  passphrase?: string
  group?: string
  tags: string[]
  pinned?: boolean
  sortOrder?: number
  createdAt: number
  updatedAt: number
}

export interface ResourceMetrics {
  cpu: {
    usage: number // 百分比
    loadAverage?: number
  }
  memory: {
    total: number // MB
    used: number // MB
    free: number // MB
    usage: number // 百分比
  }
  disk: {
    total: number // GB
    used: number // GB
    free: number // GB
    usage: number // 百分比
    mountPoint: string
  }
  network: {
    uploadSpeed: number // KB/s
    downloadSpeed: number // KB/s
    uploadTotal?: number // KB
    downloadTotal?: number // KB
    interface: string
  }
  timestamp: number
}

export interface ConnectionInstance {
  id: string
  hostId: string
  status: 'connecting' | 'connected' | 'disconnected' | 'error' | 'reconnecting'
  terminalId?: string
  sftpEnabled?: boolean
  createdAt: number
  connectedAt?: number
  disconnectedAt?: number
  error?: string
  resourceMetrics?: ResourceMetrics
}

export interface TerminalConfig {
  fontSize: number
  fontFamily: string
  theme: TerminalTheme
  cursorStyle: 'block' | 'underline' | 'bar'
  cursorBlink: boolean
  scrollback: number
}

export interface TerminalTheme {
  name: string
  foreground: string
  background: string
  cursor: string
  selection: string
  selectionForeground?: string
  black: string
  red: string
  green: string
  yellow: string
  blue: string
  magenta: string
  cyan: string
  white: string
  brightBlack: string
  brightRed: string
  brightGreen: string
  brightYellow: string
  brightBlue: string
  brightMagenta: string
  brightCyan: string
  brightWhite: string
}

export interface AppConfig {
  hosts: HostConfig[]
  terminal: TerminalConfig
  shortcuts: ShortcutConfig[]
  recentConnections: string[]
  connectionHistory: Array<{ hostId: string; timestamp: number }>
  language: 'en' | 'zh-CN'
  startAtLogin: boolean
  autoCheckUpdates: boolean
}

export interface ShortcutConfig {
  id: string
  name: string
  key: string
  command: string
  description: string
}

export interface SSHConnectionOptions {
  host: string
  port: number
  username: string
  password?: string
  privateKey?: Buffer
  passphrase?: string
  readyTimeout?: number
  keepaliveInterval?: number
  keepaliveCountMax?: number
}

export interface TerminalData {
  data: string
  type: 'stdout' | 'stderr' | 'exit'
}

// SFTP file management types
export type FileType = 'file' | 'directory' | 'symlink' | 'other'

export interface FileEntry {
  name: string
  path: string
  type: FileType
  size: number
  permissions: string
  owner: string
  group: string
  modifiedTime: number
  accessedTime: number
}

export type TransferStatus = 'pending' | 'uploading' | 'downloading' | 'success' | 'error' | 'cancelled'

export interface TransferTask {
  id: string
  connectionId: string
  fileName: string
  localPath: string
  remotePath: string
  size: number
  transferred: number
  progress: number // 0-100
  status: TransferStatus
  speed: number // bytes per second
  startTime: number
  endTime?: number
  error?: string
  type: 'upload' | 'download'
}

export interface FileStats {
  name: string
  path: string
  type: FileType
  size: number
  permissions: string
  owner: string
  group: string
  modifiedTime: number
  accessedTime: number
}

export interface SFTPServiceConfig {
  enabled: boolean
  autoSetup: boolean
  maxConcurrentTransfers: number
  chunkSize: number // bytes
  timeout: number // milliseconds
}

export interface ListDirectoryResult {
  path: string
  files: FileEntry[]
  success: boolean
  error?: string
}

export interface SFTPOperationResult {
  success: boolean
  error?: string
  message?: string
}

export interface CreateHostInput {
  name: string
  host: string
  port: number
  username: string
  password?: string
  privateKey?: string
  passphrase?: string
  group?: string
  tags?: string[]
}

export interface TransferProgressEvent {
  connectionId: string
  fileName: string
  progress: number
  transferred: number
  total: number
  type: 'upload' | 'download'
}

export interface IPCChannels {
  // Host management
  'host:create': CreateHostInput
  'host:update': HostConfig
  'host:delete': string
  'host:list': void
  'host:get': string
  'host:reorder': string[]
  
  // Connection management
  'connection:create': { hostId: string }
  'connection:connect': string
  'connection:disconnect': string
  'connection:list': void
  'connection:get': string
  
  // Terminal communication
  'terminal:write': { connectionId: string; data: string }
  'terminal:resize': { connectionId: string; cols: number; rows: number }
  'terminal:data': { connectionId: string; data: TerminalData }
  
  // Config management
  'config:get': void
  'config:update': Partial<AppConfig>
  'config:export': void
  'config:import': void
  'config:reset': void
  'app:info': void
  'app:check-for-updates': void
  'app:open-external': { url: string }
  
  // Events
  'connection:status': { connectionId: string; status: ConnectionInstance['status']; error?: string }
  'terminal:ready': { connectionId: string; terminalId: string }
  'resource:metrics': { connectionId: string; metrics: ResourceMetrics }
  'transfer:progress': TransferProgressEvent
  
  // SFTP file management
  'sftp:list': { connectionId: string; path?: string }
  'sftp:stats': { connectionId: string; path: string }
  'sftp:upload': { connectionId: string; localPath: string; remotePath: string }
  'sftp:download': { connectionId: string; remotePath: string; localPath: string }
  'sftp:delete': { connectionId: string; path: string }
  'sftp:rename': { connectionId: string; oldPath: string; newPath: string }
  'sftp:mkdir': { connectionId: string; path: string }
  'sftp:rmdir': { connectionId: string; path: string }
  
  // Working directory management
  'pwd:get': { connectionId: string }
}

export interface GetWorkingDirectoryResult {
  success: boolean
  path?: string
  error?: string
}

export interface ConfigOperationResult {
  success: boolean
  error?: string
  filePath?: string
  config?: AppConfig
}

export interface AppInfo {
  name: string
  version: string
  platform: string
  arch: string
  osRelease: string
  electronVersion: string
  nodeVersion: string
  repoUrl: string
  releasesUrl: string
  issuesUrl: string
}

export interface UpdateCheckResult {
  success: boolean
  hasUpdate?: boolean
  currentVersion: string
  latestVersion?: string
  releaseUrl?: string
  releaseNotes?: string
  error?: string
}
