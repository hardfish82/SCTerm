import { v4 as uuidv4 } from 'uuid'
import { CreateHostInput, HostConfig } from '../shared/types'
import { ConfigManager } from './config-manager'

export class HostManager {
  constructor(private configManager: ConfigManager) {}

  createHost(hostConfig: CreateHostInput): HostConfig {
    const config = this.configManager.getConfig()
    const now = Date.now()
    const normalizedPort = Number.isInteger(hostConfig.port) && hostConfig.port >= 1 && hostConfig.port <= 65535
      ? hostConfig.port
      : 22

    const newHost: HostConfig = {
      ...hostConfig,
      name: hostConfig.name.trim(),
      host: hostConfig.host.trim(),
      username: hostConfig.username.trim(),
      port: normalizedPort,
      group: hostConfig.group?.trim() || undefined,
      id: uuidv4(),
      tags: Array.isArray(hostConfig.tags)
        ? hostConfig.tags.map((t) => t.trim()).filter(Boolean)
        : [],
      createdAt: now,
      updatedAt: now
    }

    const updatedHosts = [...config.hosts, newHost]
    this.configManager.updateConfig({ hosts: updatedHosts })

    return newHost
  }

  updateHost(hostConfig: HostConfig): HostConfig {
    const config = this.configManager.getConfig()
    const index = config.hosts.findIndex(h => h.id === hostConfig.id)
    
    if (index === -1) {
      throw new Error(`Host with id ${hostConfig.id} not found`)
    }

    const normalizedPort = Number.isInteger(hostConfig.port) && hostConfig.port >= 1 && hostConfig.port <= 65535
      ? hostConfig.port
      : 22

    const updatedHost: HostConfig = {
      ...hostConfig,
      name: hostConfig.name.trim(),
      host: hostConfig.host.trim(),
      username: hostConfig.username.trim(),
      port: normalizedPort,
      group: hostConfig.group?.trim() || undefined,
      tags: Array.isArray(hostConfig.tags)
        ? hostConfig.tags.map((t) => t.trim()).filter(Boolean)
        : [],
      updatedAt: Date.now()
    }

    const updatedHosts = [...config.hosts]
    updatedHosts[index] = updatedHost
    this.configManager.updateConfig({ hosts: updatedHosts })
    
    return updatedHost
  }

  duplicateHost(hostId: string, customName?: string): HostConfig {
    const source = this.getHost(hostId)
    if (!source) {
      throw new Error(`Host with id ${hostId} not found`)
    }

    return this.createHost({
      name: customName?.trim() || `${source.name} (副本)`,
      host: source.host,
      port: source.port,
      username: source.username,
      password: source.password,
      privateKey: source.privateKey,
      passphrase: source.passphrase,
      group: source.group,
      tags: [...source.tags]
    })
  }

  deleteHost(hostId: string): boolean {
    const config = this.configManager.getConfig()
    const initialLength = config.hosts.length
    
    config.hosts = config.hosts.filter(h => h.id !== hostId)
    this.configManager.updateConfig({ hosts: config.hosts })
    
    return config.hosts.length < initialLength
  }

  listHosts(): HostConfig[] {
    return this.configManager.getConfig().hosts
  }

  reorderHosts(orderedIds: string[]): HostConfig[] {
    const config = this.configManager.getConfig()
    const hostMap = new Map(config.hosts.map((h) => [h.id, h]))
    const reordered: HostConfig[] = []

    for (const id of orderedIds) {
      const host = hostMap.get(id)
      if (host) {
        reordered.push(host)
        hostMap.delete(id)
      }
    }

    // 保留未包含在 orderedIds 中的主机（例如筛选视图下）
    for (const remaining of hostMap.values()) {
      reordered.push(remaining)
    }

    const updatedHosts = reordered.map((host, index) => ({
      ...host,
      sortOrder: index
    }))

    this.configManager.updateConfig({ hosts: updatedHosts })
    return updatedHosts
  }

  getHost(hostId: string): HostConfig | null {
    return this.configManager.getConfig().hosts.find(h => h.id === hostId) || null
  }

  getHostsByGroup(group: string): HostConfig[] {
    return this.configManager.getConfig().hosts.filter(h => h.group === group)
  }

  searchHosts(query: string): HostConfig[] {
    const lowerQuery = query.toLowerCase()
    return this.configManager.getConfig().hosts.filter(host =>
      host.name.toLowerCase().includes(lowerQuery) ||
      host.host.toLowerCase().includes(lowerQuery) ||
      host.username.toLowerCase().includes(lowerQuery) ||
      host.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
    )
  }
}