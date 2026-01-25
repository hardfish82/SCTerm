import { v4 as uuidv4 } from 'uuid'
import { HostConfig } from '../shared/types'
import { ConfigManager } from './config-manager'

export class HostManager {
  constructor(private configManager: ConfigManager) {}

  createHost(hostConfig: Omit<HostConfig, 'id' | 'createdAt' | 'updatedAt' | 'tags'>): HostConfig {
    const config = this.configManager.getConfig()
    const now = Date.now()
    
    const newHost: HostConfig = {
      ...hostConfig,
      id: uuidv4(),
      tags: hostConfig.tags || [],
      createdAt: now,
      updatedAt: now
    }

    config.hosts.push(newHost)
    // 配置更新已经是异步的
    this.configManager.updateConfig({ hosts: config.hosts })
    
    return newHost
  }

  updateHost(hostConfig: HostConfig): HostConfig {
    const config = this.configManager.getConfig()
    const index = config.hosts.findIndex(h => h.id === hostConfig.id)
    
    if (index === -1) {
      throw new Error(`Host with id ${hostConfig.id} not found`)
    }

    const updatedHost: HostConfig = {
      ...hostConfig,
      updatedAt: Date.now()
    }

    config.hosts[index] = updatedHost
    this.configManager.updateConfig({ hosts: config.hosts })
    
    return updatedHost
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