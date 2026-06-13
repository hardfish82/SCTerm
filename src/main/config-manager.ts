import Store from 'electron-store'
import { AppConfig, TerminalConfig, ShortcutConfig } from '../shared/types'
import {
  DEFAULT_TERMINAL_CONFIG,
  DEFAULT_TERMINAL_THEME,
  getTerminalThemeByName
} from '../shared/terminal-themes'
import { normalizeShortcutKey } from '../shared/shortcut-utils'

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
  private cachedConfig: AppConfig | null = null

  constructor() {
    try {
      this.store = new Store<AppConfig>({
        defaults: DEFAULT_CONFIG
      })
      this.store.store // 触发读取验证
    } catch (_e) {
      // 旧版本加密文件无法读取，重置为默认配置
      console.log('旧配置已加密，将使用默认配置')
      const fresh = new Store<AppConfig>({ defaults: DEFAULT_CONFIG })
      fresh.clear()
      this.store = fresh
    }
    this.cachedConfig = this.normalizeConfig(this.store.store)
  }

  getConfig(): AppConfig {
    if (!this.cachedConfig) {
      this.cachedConfig = this.normalizeConfig(this.store.store)
    }
    return this.cachedConfig
  }

  updateConfig(config: Partial<AppConfig>): void {
    const currentConfig = this.getConfig()
    const updatedConfig = this.normalizeConfig({ ...currentConfig, ...config })
    this.cachedConfig = updatedConfig
    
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
    this.cachedConfig = normalizedConfig
    return normalizedConfig
  }

  resetToDefaults(): void {
    this.store.clear()
    this.store.set(DEFAULT_CONFIG)
    this.cachedConfig = DEFAULT_CONFIG
  }

  private normalizeConfig(config: Partial<AppConfig>): AppConfig {
    return {
      ...DEFAULT_CONFIG,
      ...config,
      shortcuts:
        Array.isArray(config.shortcuts) && config.shortcuts.length > 0
          ? config.shortcuts.map((shortcut) => ({
              ...shortcut,
              key: normalizeShortcutKey(shortcut.key)
            }))
          : DEFAULT_SHORTCUTS,
      hosts: Array.isArray(config.hosts) ? config.hosts : [],
      recentConnections: Array.isArray(config.recentConnections) ? config.recentConnections : [],
      language: config.language === 'en' ? 'en' : 'zh-CN',
      startAtLogin: Boolean(config.startAtLogin),
      autoCheckUpdates: config.autoCheckUpdates !== false,
      terminal: {
        ...DEFAULT_TERMINAL_CONFIG,
        ...(config.terminal || {}),
        theme: getTerminalThemeByName(config.terminal?.theme?.name || DEFAULT_TERMINAL_THEME.name)
      }
    }
  }
}
