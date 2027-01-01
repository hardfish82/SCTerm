import { ConfigManager } from '../config-manager'

jest.mock('electron-store', () => {
  return jest.fn().mockImplementation((options?: { defaults?: Record<string, unknown> }) => {
    let data: Record<string, unknown> = options?.defaults ? JSON.parse(JSON.stringify(options.defaults)) : {}
    return {
      get store() {
        return data
      },
      set(val: Record<string, unknown>) {
        data = JSON.parse(JSON.stringify(val))
      },
      clear() {
        data = {}
      }
    }
  })
})

describe('ConfigManager', () => {
  let configManager: ConfigManager

  beforeEach(() => {
    configManager = new ConfigManager()
  })

  describe('getConfig', () => {
    it('should return default config initially', () => {
      const config = configManager.getConfig()

      expect(config).toMatchObject({
        hosts: [],
        terminal: expect.any(Object),
        shortcuts: expect.any(Array),
        recentConnections: []
      })
    })
  })

  describe('updateConfig', () => {
    it('should merge partial config with existing config', () => {
      const initialConfig = configManager.getConfig()
      
      const update = {
        hosts: [
          {
            id: 'test-id',
            name: 'Test Server',
            host: 'test.com',
            port: 22,
            username: 'root',
            tags: [],
            createdAt: 1000,
            updatedAt: 1000
          }
        ]
      }

      configManager.updateConfig(update)
      const updatedConfig = configManager.getConfig()

      expect(updatedConfig.hosts).toHaveLength(1)
      expect(updatedConfig.hosts[0]).toMatchObject(update.hosts[0])
      expect(updatedConfig.terminal).toEqual(initialConfig.terminal)
      expect(updatedConfig.shortcuts).toEqual(initialConfig.shortcuts)
    })
  })

  describe('getTerminalConfig', () => {
    it('should return terminal config', () => {
      const terminalConfig = configManager.getTerminalConfig()

      expect(terminalConfig).toMatchObject({
        fontSize: 14,
        fontFamily: 'Menlo, Monaco, "Courier New", monospace',
        theme: expect.any(Object),
        cursorStyle: 'block',
        cursorBlink: true,
        scrollback: 10000
      })
    })
  })

  describe('updateTerminalConfig', () => {
    it('should update terminal config', () => {
      const update = {
        fontSize: 16,
        cursorStyle: 'underline' as const
      }

      configManager.updateTerminalConfig(update)
      const terminalConfig = configManager.getTerminalConfig()

      expect(terminalConfig.fontSize).toBe(16)
      expect(terminalConfig.cursorStyle).toBe('underline')
      expect(terminalConfig.fontFamily).toBe('Menlo, Monaco, "Courier New", monospace') // unchanged
    })
  })

  describe('getShortcuts', () => {
    it('should return default shortcuts', () => {
      const shortcuts = configManager.getShortcuts()

      expect(shortcuts).toHaveLength(7)
      expect(shortcuts[0]).toMatchObject({
        id: 'new-connection',
        name: 'New Connection',
        key: 'CmdOrCtrl+N',
        command: 'connection:new',
        description: 'Create a new SSH connection'
      })
    })
  })

  describe('updateShortcuts', () => {
    it('should update shortcuts', () => {
      const newShortcuts = [
        {
          id: 'custom-shortcut',
          name: 'Custom',
          key: 'CmdOrCtrl+K',
          command: 'custom:action',
          description: 'Custom action'
        }
      ]

      configManager.updateShortcuts(newShortcuts)
      const shortcuts = configManager.getShortcuts()

      expect(shortcuts).toHaveLength(1)
      expect(shortcuts[0]).toEqual(newShortcuts[0])
    })
  })

  describe('addRecentConnection', () => {
    it('should add connection to recent list', () => {
      configManager.addRecentConnection('host-1')
      configManager.addRecentConnection('host-2')
      configManager.addRecentConnection('host-1') // Should move to front

      const recent = configManager.getRecentConnections()

      expect(recent).toEqual(['host-1', 'host-2'])
    })

    it('should limit recent connections to 10', () => {
      for (let i = 1; i <= 15; i++) {
        configManager.addRecentConnection(`host-${i}`)
      }

      const recent = configManager.getRecentConnections()

      expect(recent).toHaveLength(10)
      expect(recent[0]).toBe('host-15')
      expect(recent[9]).toBe('host-6')
    })
  })

  describe('clearRecentConnections', () => {
    it('should clear recent connections', () => {
      configManager.addRecentConnection('host-1')
      configManager.addRecentConnection('host-2')

      configManager.clearRecentConnections()
      const recent = configManager.getRecentConnections()

      expect(recent).toHaveLength(0)
    })
  })

  describe('resetToDefaults', () => {
    it('should reset config to defaults', () => {
      // Modify config
      configManager.updateConfig({
        hosts: [
          {
            id: 'test-id',
            name: 'Test Server',
            host: 'test.com',
            port: 22,
            username: 'root',
            tags: [],
            createdAt: 1000,
            updatedAt: 1000
          }
        ]
      })

      configManager.addRecentConnection('host-1')

      // Reset to defaults
      configManager.resetToDefaults()

      const config = configManager.getConfig()

      expect(config.hosts).toHaveLength(0)
      expect(config.recentConnections).toHaveLength(0)
      expect(config.shortcuts).toHaveLength(7) // Default shortcuts
    })
  })
})