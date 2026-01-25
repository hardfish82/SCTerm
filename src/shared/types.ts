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
  createdAt: number
  updatedAt: number
}

export interface ConnectionInstance {
  id: string
  hostId: string
  status: 'connecting' | 'connected' | 'disconnected' | 'error'
  terminalId?: string
  createdAt: number
  connectedAt?: number
  disconnectedAt?: number
  error?: string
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
  language: 'en' | 'zh-CN'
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

export interface IPCChannels {
  // Host management
  'host:create': HostConfig
  'host:update': HostConfig
  'host:delete': string
  'host:list': void
  'host:get': string
  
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
  
  // Events
  'connection:status': { connectionId: string; status: ConnectionInstance['status']; error?: string }
  'terminal:ready': { connectionId: string; terminalId: string }
}