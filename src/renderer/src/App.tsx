import React, { useState, useEffect, useCallback } from 'react'
import { MergedLayout } from './components/MergedLayout'
import { LocaleProvider } from './LocaleContext'
import {
  CreateHostInput,
  HostConfig,
  ConnectionInstance,
  TerminalConfig,
  AppConfig
} from '../../shared/types'

// 定义终端标签页类型
interface TerminalTab {
  id: string
  hostId: string
  connectionId: string
  title: string
  hostName: string
  status: ConnectionInstance['status']
}

function AppContent(): React.ReactElement {
  const [hosts, setHosts] = useState<HostConfig[]>([])
  const [connections, setConnections] = useState<ConnectionInstance[]>([])
  const [terminalTabs, setTerminalTabs] = useState<TerminalTab[]>([])
  const [activeTerminalTab, setActiveTerminalTab] = useState<string | null>(null)
  const [terminalConfig, setTerminalConfig] = useState<TerminalConfig | null>(null)
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // 标签页管理函数
  const handleCloseTerminalTab = useCallback(
    (tabId: string) => {
      const tab = terminalTabs.find((t) => t.id === tabId)
      if (tab) {
        window.electronAPI.disconnect(tab.connectionId).catch(console.error)
      }

      setTerminalTabs((prev) => prev.filter((t) => t.id !== tabId))

      if (activeTerminalTab === tabId) {
        const remainingTabs = terminalTabs.filter((t) => t.id !== tabId)
        if (remainingTabs.length > 0) {
          setActiveTerminalTab(remainingTabs[0].id)
        } else {
          setActiveTerminalTab(null)
        }
      }
    },
    [terminalTabs, activeTerminalTab]
  )

  const handleReconnectTerminalTab = useCallback(
    async (tabId: string) => {
      const tab = terminalTabs.find((t) => t.id === tabId)
      if (!tab) return

      try {
        await window.electronAPI.reconnect(tab.connectionId)
      } catch (error) {
        console.error('Failed to reconnect:', error)
      }
    },
    [terminalTabs]
  )

  // 主机管理函数
  const handleCreateHost = useCallback(
    async (hostData: CreateHostInput) => {
      try {
        await window.electronAPI.createHost(hostData)
        // 重新加载主机列表
        const hosts = await window.electronAPI.listHosts()
        setHosts(hosts)
      } catch (error) {
        console.error('Failed to create host:', error)
      }
    },
    []
  )

  const handleUpdateHost = useCallback(async (hostData: HostConfig) => {
    try {
      await window.electronAPI.updateHost(hostData)
      // 重新加载主机列表
      const hosts = await window.electronAPI.listHosts()
      setHosts(hosts)
    } catch (error) {
      console.error('Failed to update host:', error)
    }
  }, [])

  const handleDeleteHost = useCallback(async (hostId: string) => {
    try {
      await window.electronAPI.deleteHost(hostId)
      // 重新加载主机列表
      const hosts = await window.electronAPI.listHosts()
      setHosts(hosts)
    } catch (error) {
      console.error('Failed to delete host:', error)
    }
  }, [])

  const handleReorderHosts = useCallback(async (orderedIds: string[]) => {
    try {
      const updatedHosts = await window.electronAPI.reorderHosts(orderedIds)
      if (Array.isArray(updatedHosts)) {
        setHosts(updatedHosts)
      }
    } catch (error) {
      console.error('Failed to reorder hosts:', error)
    }
  }, [])

  const handleReorderTerminalTabs = useCallback((fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return
    setTerminalTabs((prev) => {
      if (fromIndex >= prev.length || toIndex >= prev.length) return prev
      const next = [...prev]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return next
    })
  }, [])

  const handleConnect = useCallback(
    async (hostId: string, insertAfterTabId?: string) => {
      try {
        const host = hosts.find((h) => h.id === hostId)
        if (!host) return

        const connection = await window.electronAPI.createConnection({ hostId })

        // 将新连接添加到connections状态
        setConnections((prev) => [...prev, connection])

        // 创建标签页时使用连接的实际状态，而不是硬编码为'connecting'
        const newTab: TerminalTab = {
          id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hostId,
          connectionId: connection.id,
          title: `${host.name} (${host.host})`,
          hostName: host.name,
          status: connection.status || 'connecting'
        }

        setTerminalTabs((prev) => {
          if (insertAfterTabId) {
            const idx = prev.findIndex((t) => t.id === insertAfterTabId)
            if (idx !== -1) {
              const next = [...prev]
              next.splice(idx + 1, 0, newTab)
              return next
            }
          }
          return [...prev, newTab]
        })
        setActiveTerminalTab(newTab.id)

        // 开始连接
        await window.electronAPI.connect(connection.id)

        // 记录连接使用历史
        const now = Date.now()
        const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000
        setAppConfig(prev => {
          if (!prev) return prev
          const history = prev.connectionHistory || []
          const newHistory = [...history.filter(h => h.timestamp > thirtyDaysAgo), { hostId, timestamp: now }]
          window.electronAPI.updateConfig({ connectionHistory: newHistory })
          return { ...prev, connectionHistory: newHistory }
        })
      } catch (error) {
        console.error('Failed to connect:', error)
      }
    },
    [hosts]
  )

  const handleDuplicateTerminalTab = useCallback(
    async (tabId: string) => {
      const tab = terminalTabs.find((t) => t.id === tabId)
      if (!tab) return
      const hostId = tab.hostId || connections.find((c) => c.id === tab.connectionId)?.hostId
      if (!hostId) return
      await handleConnect(hostId, tabId)
    },
    [terminalTabs, connections, handleConnect]
  )

  // 配置更新函数
  const handleUpdateTerminalConfig = async (config: Partial<TerminalConfig>) => {
    try {
      // 合并现有配置和新配置
      const mergedConfig = terminalConfig
        ? { ...terminalConfig, ...config }
        : (config as TerminalConfig)
      await window.electronAPI.updateConfig({ terminal: mergedConfig })
      // 重新加载配置
      const newConfig = await window.electronAPI.getConfig()
      setTerminalConfig(newConfig.terminal)
      setAppConfig(newConfig)
    } catch (error) {
      console.error('Failed to update terminal config:', error)
    }
  }

  const handleUpdateAppConfig = async (config: Partial<AppConfig>) => {
    try {
      await window.electronAPI.updateConfig(config)
      // 重新加载配置
      const newConfig = await window.electronAPI.getConfig()
      setTerminalConfig(newConfig.terminal)
      setAppConfig(newConfig)
    } catch (error) {
      console.error('Failed to update app config:', error)
    }
  }

  // 处理终端标签页切换
  const handleSwitchTerminalTab = useCallback((tabId: string) => {
    setActiveTerminalTab(tabId)
  }, [])

  // 处理终端标签页切换快捷键
  const handleNextTerminalTab = useCallback(() => {
    if (terminalTabs.length > 1) {
      const currentIndex = terminalTabs.findIndex((t) => t.id === activeTerminalTab)
      const nextIndex = (currentIndex + 1) % terminalTabs.length
      setActiveTerminalTab(terminalTabs[nextIndex].id)
    }
  }, [terminalTabs, activeTerminalTab])

  const handlePreviousTerminalTab = useCallback(() => {
    if (terminalTabs.length > 1) {
      const currentIndex = terminalTabs.findIndex((t) => t.id === activeTerminalTab)
      const previousIndex = (currentIndex - 1 + terminalTabs.length) % terminalTabs.length
      setActiveTerminalTab(terminalTabs[previousIndex].id)
    }
  }, [terminalTabs, activeTerminalTab])

  // 初始化 - 只执行一次
  useEffect(() => {
    console.log('AppContent mounted - initialization')

    const init = async () => {
      try {
        // 加载主机列表
        const hosts: HostConfig[] = await window.electronAPI.listHosts()
        setHosts(hosts)

        // 加载连接列表
        const connections: ConnectionInstance[] = await window.electronAPI.listConnections()
        setConnections(connections)

        // 同步标签页状态
        setTerminalTabs((prev) =>
          prev.map((tab) => {
            const connection = connections.find((c) => c.id === tab.connectionId)
            return connection ? { ...tab, status: connection.status } : tab
          })
        )

        // 加载配置
        const config = await window.electronAPI.getConfig()
        setTerminalConfig(config.terminal)
        setAppConfig(config)
      } catch (error) {
        console.error('Initialization error:', error)
      } finally {
        setIsLoading(false)
      }
    }

    init()

    const unsubscribe = window.electronAPI.onConnectionStatus((data) => {
      console.log('Connection status update:', data)
      // 直接更新状态，避免调用loadConnections导致循环
      setConnections((prev) =>
        prev.map((conn) =>
          conn.id === data.connectionId ? { ...conn, status: data.status } : conn
        )
      )
      setTerminalTabs((prev) =>
        prev.map((tab) =>
          tab.connectionId === data.connectionId ? { ...tab, status: data.status } : tab
        )
      )
    })

    // 监听资源监控事件
    const unsubscribeResourceMetrics = window.electronAPI.onResourceMetrics((data) => {
      console.log('Resource metrics update:', data.connectionId, data.metrics)
      // 直接更新连接对象的resourceMetrics
      setConnections((prev) =>
        prev.map((conn) =>
          conn.id === data.connectionId
            ? { ...conn, resourceMetrics: data.metrics }
            : conn
        )
      )
    })

    return () => {
      unsubscribe()
      unsubscribeResourceMetrics()
    }
  }, []) // 空依赖数组，只执行一次

  // 键盘事件监听已经移到 MergedLayout 组件中处理，这里不再重复处理
  // 这样可以避免重复的事件监听和潜在的循环调用

  return (
    <LocaleProvider locale={(appConfig?.language as 'zh-CN' | 'en') || 'zh-CN'}>
    <MergedLayout
      hosts={hosts}
      connections={connections}
      terminalTabs={terminalTabs}
      activeTerminalTab={activeTerminalTab}
      terminalConfig={terminalConfig}
      appConfig={appConfig}
      isLoading={isLoading}
      onCloseTerminalTab={handleCloseTerminalTab}
      onReconnectTerminalTab={handleReconnectTerminalTab}
      onDuplicateTerminalTab={handleDuplicateTerminalTab}
      onSwitchTerminalTab={handleSwitchTerminalTab}
      onNextTerminalTab={handleNextTerminalTab}
      onPreviousTerminalTab={handlePreviousTerminalTab}
      onReorderTerminalTabs={handleReorderTerminalTabs}
      onCreateHost={handleCreateHost}
      onUpdateHost={handleUpdateHost}
      onDeleteHost={handleDeleteHost}
      onReorderHosts={handleReorderHosts}
      onConnect={handleConnect}
      onRefreshHosts={async () => {
        const hosts = await window.electronAPI.listHosts()
        setHosts(hosts)
      }}
      onUpdateTerminalConfig={handleUpdateTerminalConfig}
      onUpdateAppConfig={handleUpdateAppConfig}
    />
    </LocaleProvider>
  )
}

function App(): React.ReactElement {
  return <AppContent />
}

export default App
