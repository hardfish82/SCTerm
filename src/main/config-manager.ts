import Store from 'electron-store'
import { AppConfig, TerminalConfig, TerminalTheme, ShortcutConfig } from '../shared/types'

const DEFAULT_TERMINAL_THEME: TerminalTheme = {
  name: 'Default',
  foreground: '#ffffff',
  background: '#1e1e1e',
  cursor: '#ffffff',
  selection: '#264f78',
  black: '#000000',
  red: '#cd3131',
  green: '#0dbc79',
  yellow: '#e5e510',
  blue: '#2472c8',
  magenta: '#bc3fbc',
  cyan: '#11a8cd',
  white: '#e5e5e5',
  brightBlack: '#666666',
  brightRed: '#f14c4c',
  brightGreen: '#23d18b',
  brightYellow: '#f5f543',
  brightBlue: '#3b8eea',
  brightMagenta: '#d670d6',
  brightCyan: '#29b8db',
  brightWhite: '#ffffff'
}

const DEFAULT_TERMINAL_CONFIG: TerminalConfig = {
  fontSize: 14,
  fontFamily: 'Menlo, Monaco, "Courier New", monospace',
  theme: DEFAULT_TERMINAL_THEME,
  cursorStyle: 'block',
  cursorBlink: true,
  scrollback: 10000
}

const DEFAULT_SHORTCUTS: ShortcutConfig[] = [
  {
    id: 'new-connection',
    name: 'New Connection',
    key: 'CmdOrCtrl+N',
    command: 'connection:new',
    description: 'Create a new SSH connection'
  },
  {
    id: 'close-tab',
    name: 'Close Tab',
    key: 'CmdOrCtrl+W',
    command: 'tab:close',
    description: 'Close current terminal tab'
  },
  {
    id: 'next-tab',
    name: 'Next Tab',
    key: 'CmdOrCtrl+Tab',
    command: 'tab:next',
    description: 'Switch to next terminal tab'
  },
  {
    id: 'prev-tab',
    name: 'Previous Tab',
    key: 'CmdOrCtrl+Shift+Tab',
    command: 'tab:previous',
    description: 'Switch to previous terminal tab'
  },
  {
    id: 'copy',
    name: 'Copy',
    key: 'CmdOrCtrl+C',
    command: 'terminal:copy',
    description: 'Copy selected text from terminal'
  },
  {
    id: 'paste',
    name: 'Paste',
    key: 'CmdOrCtrl+V',
    command: 'terminal:paste',
    description: 'Paste text into terminal'
  },
  {
    id: 'clear',
    name: 'Clear Terminal',
    key: 'CmdOrCtrl+K',
    command: 'terminal:clear',
    description: 'Clear terminal screen'
  },
  {
    id: 'find',
    name: 'Find',
    key: 'CmdOrCtrl+F',
    command: 'terminal:find',
    description: 'Search in terminal output'
  }
]

const DEFAULT_CONFIG: AppConfig = {
  hosts: [],
  terminal: DEFAULT_TERMINAL_CONFIG,
  shortcuts: DEFAULT_SHORTCUTS,
  recentConnections: [],
  language: 'zh-CN',
  startAtLogin: false,
  autoCheckUpdates: true
}

export class ConfigManager {
  private store: Store<AppConfig>

  constructor() {
    this.store = new Store<AppConfig>({
      defaults: DEFAULT_CONFIG,
      encryptionKey: 'scterm-config-encryption-key'
    })
  }

  getConfig(): AppConfig {
    return this.normalizeConfig(this.store.store)
  }

  updateConfig(config: Partial<AppConfig>): void {
    const currentConfig = this.getConfig()
    const updatedConfig = this.normalizeConfig({ ...currentConfig, ...config })
    
    // 使用异步写入，避免阻塞主线程
    Promise.resolve().then(() => {
      this.store.set(updatedConfig)
    }).catch(error => {
      console.error('Failed to save config:', error)
    })
  }

  getTerminalConfig(): TerminalConfig {
    return this.getConfig().terminal
  }

  updateTerminalConfig(config: Partial<TerminalConfig>): void {
    const currentConfig = this.getConfig()
    const updatedTerminalConfig = { ...currentConfig.terminal, ...config }
    this.updateConfig({ terminal: updatedTerminalConfig })
  }

  getShortcuts(): ShortcutConfig[] {
    return this.getConfig().shortcuts
  }

  updateShortcuts(shortcuts: ShortcutConfig[]): void {
    this.updateConfig({ shortcuts })
  }

  addRecentConnection(hostId: string): void {
    const config = this.getConfig()
    const recent = config.recentConnections.filter(id => id !== hostId)
    recent.unshift(hostId)
    
    if (recent.length > 10) {
      recent.pop()
    }
    
    this.updateConfig({ recentConnections: recent })
  }

  getRecentConnections(): string[] {
    return this.getConfig().recentConnections
  }

  clearRecentConnections(): void {
    this.updateConfig({ recentConnections: [] })
  }

  getLanguage(): 'en' | 'zh-CN' {
    return this.getConfig().language
  }

  updateLanguage(language: 'en' | 'zh-CN'): void {
    this.updateConfig({ language })
  }

  importConfig(config: Partial<AppConfig>): AppConfig {
    const normalizedConfig = this.normalizeConfig({
      ...DEFAULT_CONFIG,
      ...config,
      terminal: {
        ...DEFAULT_TERMINAL_CONFIG,
        ...(config.terminal || {})
      }
    })

    this.store.set(normalizedConfig)
    return normalizedConfig
  }

  resetToDefaults(): void {
    this.store.clear()
    this.store.set(DEFAULT_CONFIG)
  }

  private normalizeConfig(config: Partial<AppConfig>): AppConfig {
    return {
      ...DEFAULT_CONFIG,
      ...config,
      terminal: {
        ...DEFAULT_TERMINAL_CONFIG,
        ...(config.terminal || {})
      },
      shortcuts:
        Array.isArray(config.shortcuts) && config.shortcuts.length > 0
          ? config.shortcuts
          : DEFAULT_SHORTCUTS,
      hosts: Array.isArray(config.hosts) ? config.hosts : [],
      recentConnections: Array.isArray(config.recentConnections) ? config.recentConnections : [],
      language: config.language === 'en' ? 'en' : 'zh-CN',
      startAtLogin: Boolean(config.startAtLogin),
      autoCheckUpdates: config.autoCheckUpdates !== false
    }
  }
}
