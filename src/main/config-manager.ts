import Store from 'electron-store'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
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
  connectionHistory: [],
  language: 'zh-CN',
  startAtLogin: false,
  autoCheckUpdates: true
}

const LEGACY_ENCRYPTION_KEY = 'scterm-config-encryption-key'
const KEY_FILE_NAME = '.scterm-key'

function getElectronModules(): { app?: Electron.App; safeStorage?: Electron.SafeStorage } {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const electron = require('electron')
    return { app: electron?.app, safeStorage: electron?.safeStorage }
  } catch {
    return {}
  }
}

function resolveEncryptionKey(): { key: string; migratedFromLegacy: boolean } {
  const { app, safeStorage } = getElectronModules()
  if (!app || !safeStorage || typeof safeStorage.isEncryptionAvailable !== 'function' || !safeStorage.isEncryptionAvailable()) {
    return { key: LEGACY_ENCRYPTION_KEY, migratedFromLegacy: false }
  }

  try {
    const userDataDir = app.getPath('userData')
    const keyFilePath = path.join(userDataDir, KEY_FILE_NAME)

    if (fs.existsSync(keyFilePath)) {
      const encrypted = fs.readFileSync(keyFilePath)
      const decryptedKey = safeStorage.decryptString(encrypted)
      if (decryptedKey) {
        return { key: decryptedKey, migratedFromLegacy: false }
      }
    }

    // 首次升级到 safeStorage：生成本机专属随机 256-bit 密钥并使用系统 Keychain/DPAPI 加密保存
    const newKey = crypto.randomBytes(32).toString('hex')
    fs.mkdirSync(userDataDir, { recursive: true })
    const encryptedKey = safeStorage.encryptString(newKey)
    fs.writeFileSync(keyFilePath, encryptedKey, { mode: 0o600 })
    return { key: newKey, migratedFromLegacy: true }
  } catch (error) {
    console.warn('safeStorage key initialization failed, falling back:', error)
    return { key: LEGACY_ENCRYPTION_KEY, migratedFromLegacy: false }
  }
}

export class ConfigManager {
  private store: Store<AppConfig>

  constructor() {
    const { key, migratedFromLegacy } = resolveEncryptionKey()

    if (migratedFromLegacy) {
      this.store = this.migrateLegacyStore(key)
    } else {
      this.store = new Store<AppConfig>({
        defaults: DEFAULT_CONFIG,
        encryptionKey: key
      })
    }
  }

  private migrateLegacyStore(newKey: string): Store<AppConfig> {
    let legacyData: Partial<AppConfig> | null = null
    try {
      const legacyStore = new Store<AppConfig>({
        defaults: DEFAULT_CONFIG,
        encryptionKey: LEGACY_ENCRYPTION_KEY
      })
      const raw = legacyStore.store
      if (raw && (Array.isArray(raw.hosts) && raw.hosts.length > 0 || raw.terminal)) {
        legacyData = JSON.parse(JSON.stringify(raw))
      }
      // 清空旧密文文件以便新密钥干净写入
      if (legacyStore.path && fs.existsSync(legacyStore.path)) {
        fs.unlinkSync(legacyStore.path)
      }
    } catch (error) {
      console.warn('No legacy config to migrate or migration skipped:', error)
    }

    const store = new Store<AppConfig>({
      defaults: DEFAULT_CONFIG,
      encryptionKey: newKey
    })

    if (legacyData) {
      store.set(this.normalizeConfig(legacyData))
    }

    return store
  }

  getConfig(): AppConfig {
    return this.normalizeConfig(this.store.store || {})
  }

  updateConfig(config: Partial<AppConfig>): void {
    const currentConfig = this.getConfig()
    const updatedConfig = this.normalizeConfig({ ...currentConfig, ...config })
    this.store.set(updatedConfig)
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
      shortcuts:
        Array.isArray(config.shortcuts) && config.shortcuts.length > 0
          ? config.shortcuts.map((shortcut) => ({
              ...shortcut,
              key: normalizeShortcutKey(shortcut.key)
            }))
          : DEFAULT_SHORTCUTS,
      hosts: Array.isArray(config.hosts) ? config.hosts : [],
      recentConnections: Array.isArray(config.recentConnections) ? config.recentConnections : [],
      connectionHistory: Array.isArray(config.connectionHistory) ? config.connectionHistory : [],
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
