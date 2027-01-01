import { HostManager } from '../host-manager'
import { ConfigManager } from '../config-manager'

jest.mock('../config-manager')

describe('HostManager', () => {
  let hostManager: HostManager
  let mockConfigManager: jest.Mocked<ConfigManager>

  beforeEach(() => {
    mockConfigManager = new ConfigManager() as jest.Mocked<ConfigManager>
    mockConfigManager.getConfig.mockReturnValue({
      hosts: [],
      terminal: {
        fontSize: 14,
        fontFamily: 'Menlo, Monaco, "Courier New", monospace',
        theme: {
          name: 'Default',
          foreground: '#657b83',
          background: '#fdf6e3',
          cursor: '#657b83',
          selection: '#93a1a1',
          selectionForeground: '#fdf6e3',
          black: '#073642',
          red: '#dc322f',
          green: '#859900',
          yellow: '#b58900',
          blue: '#268bd2',
          magenta: '#d33682',
          cyan: '#2aa198',
          white: '#eee8d5',
          brightBlack: '#002b36',
          brightRed: '#cb4b16',
          brightGreen: '#586e75',
          brightYellow: '#657b83',
          brightBlue: '#839496',
          brightMagenta: '#6c71c4',
          brightCyan: '#93a1a1',
          brightWhite: '#fdf6e3'
        },
        cursorStyle: 'block',
        cursorBlink: true,
        scrollback: 10000
      },
      shortcuts: [],
      recentConnections: [],
      connectionHistory: [],
      language: 'zh-CN',
      startAtLogin: false,
      autoCheckUpdates: true
    })

    hostManager = new HostManager(mockConfigManager)
  })

  describe('createHost', () => {
    it('should create a new host with generated id and timestamps', () => {
      const hostData = {
        name: 'Test Server',
        host: '192.168.1.100',
        port: 22,
        username: 'root',
        password: 'password123',
        group: 'Production',
        tags: ['server', 'production']
      }

      const result = hostManager.createHost(hostData)

      expect(result).toMatchObject({
        ...hostData,
        id: expect.any(String),
        createdAt: expect.any(Number),
        updatedAt: expect.any(Number)
      })
      expect(mockConfigManager.updateConfig).toHaveBeenCalled()
    })

    it('should add empty tags array if not provided', () => {
      const hostData = {
        name: 'Test Server',
        host: '192.168.1.100',
        port: 22,
        username: 'root'
      }

      const result = hostManager.createHost(hostData)

      expect(result.tags).toEqual([])
    })
  })

  describe('updateHost', () => {
    it('should update an existing host', () => {
      const existingHost = {
        id: 'test-id',
        name: 'Old Name',
        host: 'old.host.com',
        port: 22,
        username: 'root',
        tags: [],
        createdAt: 1000,
        updatedAt: 1000
      }

      mockConfigManager.getConfig.mockReturnValue({
        ...mockConfigManager.getConfig(),
        hosts: [existingHost]
      })

      const updatedHost = {
        ...existingHost,
        name: 'New Name',
        host: 'new.host.com'
      }

      const result = hostManager.updateHost(updatedHost)

      expect(result.name).toBe('New Name')
      expect(result.host).toBe('new.host.com')
      expect(result.updatedAt).toBeGreaterThan(existingHost.updatedAt)
      expect(mockConfigManager.updateConfig).toHaveBeenCalled()
    })

    it('should throw error when host not found', () => {
      const nonExistentHost = {
        id: 'non-existent',
        name: 'Test',
        host: 'test.com',
        port: 22,
        username: 'root',
        tags: [],
        createdAt: 1000,
        updatedAt: 1000
      }

      expect(() => hostManager.updateHost(nonExistentHost)).toThrow(
        'Host with id non-existent not found'
      )
    })
  })

  describe('deleteHost', () => {
    it('should delete an existing host', () => {
      const host = {
        id: 'test-id',
        name: 'Test Server',
        host: 'test.com',
        port: 22,
        username: 'root',
        tags: [],
        createdAt: 1000,
        updatedAt: 1000
      }

      mockConfigManager.getConfig.mockReturnValue({
        ...mockConfigManager.getConfig(),
        hosts: [host]
      })

      const result = hostManager.deleteHost('test-id')

      expect(result).toBe(true)
      expect(mockConfigManager.updateConfig).toHaveBeenCalledWith({
        hosts: []
      })
    })

    it('should return false when host not found', () => {
      const result = hostManager.deleteHost('non-existent')

      expect(result).toBe(false)
    })
  })

  describe('listHosts', () => {
    it('should return all hosts', () => {
      const hosts = [
        {
          id: '1',
          name: 'Server 1',
          host: 'server1.com',
          port: 22,
          username: 'root',
          tags: [],
          createdAt: 1000,
          updatedAt: 1000
        },
        {
          id: '2',
          name: 'Server 2',
          host: 'server2.com',
          port: 22,
          username: 'admin',
          tags: ['production'],
          createdAt: 2000,
          updatedAt: 2000
        }
      ]

      mockConfigManager.getConfig.mockReturnValue({
        ...mockConfigManager.getConfig(),
        hosts
      })

      const result = hostManager.listHosts()

      expect(result).toEqual(hosts)
    })
  })

  describe('searchHosts', () => {
    beforeEach(() => {
      const hosts = [
        {
          id: '1',
          name: 'Production Server',
          host: 'prod.example.com',
          port: 22,
          username: 'root',
          tags: ['production', 'web'],
          createdAt: 1000,
          updatedAt: 1000
        },
        {
          id: '2',
          name: 'Database Server',
          host: 'db.example.com',
          port: 22,
          username: 'postgres',
          tags: ['database', 'production'],
          createdAt: 2000,
          updatedAt: 2000
        },
        {
          id: '3',
          name: 'Development Server',
          host: 'dev.example.com',
          port: 22,
          username: 'developer',
          tags: ['development', 'test'],
          createdAt: 3000,
          updatedAt: 3000
        }
      ]

      mockConfigManager.getConfig.mockReturnValue({
        ...mockConfigManager.getConfig(),
        hosts
      })
    })

    it('should search by host name', () => {
      const result = hostManager.searchHosts('Development')

      expect(result).toHaveLength(1)
      expect(result[0].name).toBe('Development Server')
    })

    it('should search by host address', () => {
      const result = hostManager.searchHosts('db.example')

      expect(result).toHaveLength(1)
      expect(result[0].host).toBe('db.example.com')
    })

    it('should search by username', () => {
      const result = hostManager.searchHosts('postgres')

      expect(result).toHaveLength(1)
      expect(result[0].username).toBe('postgres')
    })

    it('should search by tags', () => {
      const result = hostManager.searchHosts('web')

      expect(result).toHaveLength(1)
      expect(result[0].tags).toContain('web')
    })

    it('should return empty array for no matches', () => {
      const result = hostManager.searchHosts('nonexistent')

      expect(result).toHaveLength(0)
    })

    it('should be case insensitive', () => {
      const result = hostManager.searchHosts('PRODUCTION')

      expect(result).toHaveLength(2)
    })
  })

  describe('duplicateHost', () => {
    it('should duplicate an existing host with a new id and copied fields', () => {
      const sourceHost = {
        id: 'source-id',
        name: 'Prod Web',
        host: '10.0.0.1',
        port: 2222,
        username: 'deploy',
        password: 'secret',
        group: 'Production',
        tags: ['web', 'nginx'],
        createdAt: 1000,
        updatedAt: 1000
      }

      mockConfigManager.getConfig.mockReturnValue({
        ...mockConfigManager.getConfig(),
        hosts: [sourceHost]
      })

      const duplicated = hostManager.duplicateHost('source-id')

      expect(duplicated.id).not.toBe(sourceHost.id)
      expect(duplicated.name).toBe('Prod Web (副本)')
      expect(duplicated.host).toBe('10.0.0.1')
      expect(duplicated.port).toBe(2222)
      expect(duplicated.username).toBe('deploy')
      expect(duplicated.password).toBe('secret')
      expect(duplicated.group).toBe('Production')
      expect(duplicated.tags).toEqual(['web', 'nginx'])
      expect(duplicated.tags).not.toBe(sourceHost.tags)
      expect(mockConfigManager.updateConfig).toHaveBeenCalled()
    })

    it('should throw error when duplicating a non-existent host', () => {
      expect(() => hostManager.duplicateHost('missing-id')).toThrow(
        'Host with id missing-id not found'
      )
    })
  })

  describe('reorderHosts', () => {
    it('should reorder hosts and persist sequential sortOrder values', () => {
      const hosts = [
        { id: '1', name: 'A', host: 'a.com', port: 22, username: 'root', tags: [], createdAt: 1, updatedAt: 1 },
        { id: '2', name: 'B', host: 'b.com', port: 22, username: 'root', tags: [], createdAt: 2, updatedAt: 2 },
        { id: '3', name: 'C', host: 'c.com', port: 22, username: 'root', tags: [], createdAt: 3, updatedAt: 3 }
      ]

      mockConfigManager.getConfig.mockReturnValue({
        ...mockConfigManager.getConfig(),
        hosts
      })

      const reordered = hostManager.reorderHosts(['3', '1', '2'])

      expect(reordered.map(h => h.id)).toEqual(['3', '1', '2'])
      expect(reordered.map(h => h.sortOrder)).toEqual([0, 1, 2])
      expect(mockConfigManager.updateConfig).toHaveBeenCalledWith({
        hosts: reordered
      })
    })
  })
})