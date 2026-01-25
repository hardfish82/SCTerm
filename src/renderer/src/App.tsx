import React, { useState, useEffect, useCallback } from 'react'
import { HostManager } from './components/HostManager'
import { TerminalView } from './components/TerminalView'
import { SettingsPanel } from './components/SettingsPanel'
import { HostConfig, ConnectionInstance, TerminalConfig, ShortcutConfig, AppConfig } from '../../shared/types'

// 定义终端标签页类型
interface TerminalTab {
  id: string
  connectionId: string
  title: string
  hostName: string
  status: ConnectionInstance['status']
}

declare global {
  interface Window {
    electronAPI: {
      listHosts: () => Promise<HostConfig[]>
      createHost: (hostData: Omit<HostConfig, 'id' | 'createdAt' | 'updatedAt' | 'tags'>) => Promise<void>
      updateHost: (hostData: HostConfig) => Promise<void>
      deleteHost: (hostId: string) => Promise<void>
      listConnections: () => Promise<ConnectionInstance[]>
      createConnection: (data: { hostId: string }) => Promise<ConnectionInstance>
      connect: (connectionId: string) => Promise<void>
      disconnect: (connectionId: string) => Promise<void>
      getConfig: () => Promise<AppConfig>
      updateConfig: (config: Partial<AppConfig>) => Promise<void>
      onConnectionStatus: (callback: (data: { connectionId: string; status: ConnectionInstance['status'] }) => void) => () => void
      writeToTerminal: (connectionId: string, data: string) => Promise<void>
      resizeTerminal: (connectionId: string, cols: number, rows: number) => Promise<void>
      onTerminalData: (callback: (data: { connectionId: string; data: { data: string; type: 'stdout' | 'stderr' } }) => void) => () => void
    }
  }
}

function AppContent(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<'hosts' | 'terminal' | 'settings'>('hosts')
  const [hosts, setHosts] = useState<HostConfig[]>([])
  const [connections, setConnections] = useState<ConnectionInstance[]>([])
  const [terminalTabs, setTerminalTabs] = useState<TerminalTab[]>([])
  const [activeTerminalTab, setActiveTerminalTab] = useState<string | null>(null)
  const [terminalConfig, setTerminalConfig] = useState<TerminalConfig | null>(null)
  const [shortcuts, setShortcuts] = useState<ShortcutConfig[]>([])
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // 数据加载函数
  const loadHosts = useCallback(async () => {
    try {
      const hosts = await window.electronAPI.listHosts()
      setHosts(hosts)
    } catch (error) {
      console.error('Failed to load hosts:', error)
    }
  }, [])

  const loadConnections = useCallback(async () => {
    try {
      const connections = await window.electronAPI.listConnections()
      setConnections(connections)
    } catch (error) {
      console.error('Failed to load connections:', error)
    }
  }, [])

  const loadConfig = useCallback(async () => {
    try {
      const config = await window.electronAPI.getConfig()
      setTerminalConfig(config.terminal)
      setShortcuts(config.shortcuts)
      setAppConfig(config)
    } catch (error) {
      console.error('Failed to load config:', error)
    }
  }, [])

  // 标签页管理函数
  const handleCloseTerminalTab = useCallback((tabId: string) => {
    const tab = terminalTabs.find(t => t.id === tabId)
    if (tab) {
      window.electronAPI.disconnect(tab.connectionId).catch(console.error)
    }
    
    setTerminalTabs(prev => prev.filter(t => t.id !== tabId))
    
    if (activeTerminalTab === tabId) {
      const remainingTabs = terminalTabs.filter(t => t.id !== tabId)
      if (remainingTabs.length > 0) {
        setActiveTerminalTab(remainingTabs[0].id)
      } else {
        setActiveTerminalTab(null)
        setActiveTab('hosts')
      }
    }
  }, [terminalTabs, activeTerminalTab])

  const handleReconnectTerminalTab = useCallback(async (tabId: string) => {
    const tab = terminalTabs.find(t => t.id === tabId)
    if (!tab) return
    
    try {
      await window.electronAPI.connect(tab.connectionId)
    } catch (error) {
      console.error('Failed to reconnect:', error)
    }
  }, [terminalTabs])

  // 主机管理函数
  const handleCreateHost = useCallback(async (hostData: Omit<HostConfig, 'id' | 'createdAt' | 'updatedAt' | 'tags'>) => {
    try {
      await window.electronAPI.createHost(hostData)
      await loadHosts()
    } catch (error) {
      console.error('Failed to create host:', error)
    }
  }, [loadHosts])

  const handleUpdateHost = useCallback(async (hostData: HostConfig) => {
    try {
      await window.electronAPI.updateHost(hostData)
      await loadHosts()
    } catch (error) {
      console.error('Failed to update host:', error)
    }
  }, [loadHosts])

  const handleDeleteHost = useCallback(async (hostId: string) => {
    try {
      await window.electronAPI.deleteHost(hostId)
      await loadHosts()
    } catch (error) {
      console.error('Failed to delete host:', error)
    }
  }, [loadHosts])

  const handleConnect = useCallback(async (hostId: string) => {
    try {
      const host = hosts.find(h => h.id === hostId)
      if (!host) return
      
      const connection = await window.electronAPI.createConnection({ hostId })
      await window.electronAPI.connect(connection.id)
      
      const newTab: TerminalTab = {
        id: `tab-${Date.now()}`,
        connectionId: connection.id,
        title: `${host.name} (${host.host})`,
        hostName: host.name,
        status: 'connecting'
      }
      
      setTerminalTabs(prev => [...prev, newTab])
      setActiveTerminalTab(newTab.id)
      setActiveTab('terminal')
    } catch (error) {
      console.error('Failed to connect:', error)
    }
  }, [hosts])

  // 配置更新函数
  const handleUpdateTerminalConfig = async (config: TerminalConfig) => {
    try {
      await window.electronAPI.updateConfig({ terminal: config })
      await loadConfig()
    } catch (error) {
      console.error('Failed to update terminal config:', error)
    }
  }

  const handleUpdateShortcuts = async (shortcuts: ShortcutConfig[]) => {
    try {
      await window.electronAPI.updateConfig({ shortcuts })
      await loadConfig()
    } catch (error) {
      console.error('Failed to update shortcuts:', error)
    }
  }

  const handleUpdateAppConfig = async (config: Partial<AppConfig>) => {
    try {
      await window.electronAPI.updateConfig(config)
      await loadConfig()
    } catch (error) {
      console.error('Failed to update app config:', error)
    }
  }

  // 获取当前活动连接
  const getActiveConnection = () => {
    if (!activeTerminalTab) return null
    const tab = terminalTabs.find(t => t.id === activeTerminalTab)
    if (!tab) return null
    return connections.find(c => c.id === tab.connectionId)
  }

  // 初始化
  useEffect(() => {
    console.log('AppContent mounted')
    
    const init = async () => {
      try {
        await loadHosts()
        await loadConnections()
        await loadConfig()
      } catch (error) {
        console.error('Initialization error:', error)
      } finally {
        setIsLoading(false)
      }
    }
    
    init()
    
    const unsubscribe = window.electronAPI.onConnectionStatus((data) => {
      loadConnections()
      setTerminalTabs(prev => prev.map(tab => 
        tab.connectionId === data.connectionId ? { ...tab, status: data.status } : tab
      ))
    })
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'r' && activeTab === 'terminal' && activeTerminalTab) {
        e.preventDefault()
        handleReconnectTerminalTab(activeTerminalTab)
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'w' && activeTab === 'terminal' && activeTerminalTab) {
        e.preventDefault()
        handleCloseTerminalTab(activeTerminalTab)
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Tab' && activeTab === 'terminal' && terminalTabs.length > 1) {
        e.preventDefault()
        const currentIndex = terminalTabs.findIndex(t => t.id === activeTerminalTab)
        const nextIndex = (currentIndex + 1) % terminalTabs.length
        setActiveTerminalTab(terminalTabs[nextIndex].id)
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    
    return () => {
      unsubscribe()
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activeTab, activeTerminalTab, terminalTabs, loadHosts, loadConnections, loadConfig, handleCloseTerminalTab, handleReconnectTerminalTab])

  // 加载状态
  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <div className="w-16 h-16 bg-primary-600 rounded-lg flex items-center justify-center mx-auto mb-4">
            <span className="text-white font-bold text-2xl">S</span>
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">SCTerm</h1>
          <p className="text-gray-400">加载中...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-gray-900">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold">S</span>
            </div>
            <h1 className="text-xl font-bold text-white">SCTerm</h1>
          </div>
          
          {/* 终端标签页导航 */}
          {activeTab === 'terminal' && terminalTabs.length > 0 && (
            <div className="flex-1 mx-8">
              <div className="flex space-x-1 overflow-x-auto">
                {terminalTabs.map(tab => (
                  <div
                    key={tab.id}
                    className={`flex items-center px-4 py-2 rounded-t-lg border-t border-x border-gray-700 transition-colors min-w-40 ${
                      activeTerminalTab === tab.id
                        ? 'bg-gray-900 border-b-0'
                        : 'bg-gray-800 hover:bg-gray-700 cursor-pointer'
                    }`}
                    onClick={() => setActiveTerminalTab(tab.id)}
                  >
                    <div className={`w-2 h-2 rounded-full mr-2 ${
                      tab.status === 'connected' ? 'bg-green-500' :
                      tab.status === 'connecting' ? 'bg-yellow-500' :
                      tab.status === 'error' ? 'bg-red-500' : 'bg-gray-500'
                    }`} />
                     <span className="text-sm text-gray-300 whitespace-nowrap overflow-hidden text-ellipsis flex-1">{tab.title}</span>
                    <button
                      className="ml-2 text-gray-400 hover:text-white"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleCloseTerminalTab(tab.id)
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          <nav className="flex space-x-2">
            <button
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'hosts'
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              onClick={() => setActiveTab('hosts')}
            >
              主机管理
            </button>
            <button
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'terminal'
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              onClick={() => {
                if (terminalTabs.length > 0) {
                  setActiveTab('terminal')
                  if (!activeTerminalTab) {
                    setActiveTerminalTab(terminalTabs[0].id)
                  }
                }
              }}
              disabled={terminalTabs.length === 0}
            >
              终端 {terminalTabs.length > 0 && `(${terminalTabs.length})`}
            </button>
            <button
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'settings'
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              onClick={() => setActiveTab('settings')}
            >
              设置
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden">
        {/* 左侧主机管理侧边栏 */}
        {activeTab === 'hosts' && (
          <div className="w-80 border-r border-gray-700 overflow-y-auto">
            <HostManager
              hosts={hosts}
              onCreateHost={handleCreateHost}
              onUpdateHost={handleUpdateHost}
              onDeleteHost={handleDeleteHost}
              onConnect={handleConnect}
              onRefresh={loadHosts}
            />
          </div>
        )}
        
        {/* 右侧内容区域 */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'hosts' && (
            <div className="h-full flex items-center justify-center text-gray-500">
              <div className="text-center">
                <div className="text-4xl mb-4">🚀</div>
                <h3 className="text-xl font-medium mb-2">欢迎使用 SCTerm</h3>
                <p className="text-gray-400">从左侧选择主机进行连接</p>
                <p className="text-gray-400 text-sm mt-2">已配置 {hosts.length} 台主机</p>
              </div>
            </div>
          )}
          
          {/* 终端视图 - 始终保持挂载，只是隐藏/显示 */}
          <div className={`h-full flex flex-col ${activeTab === 'terminal' && activeTerminalTab ? 'block' : 'hidden'}`}>
            {/* 终端工具栏 */}
            <div className="bg-gray-800 border-b border-gray-700 px-4 py-2 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className={`w-3 h-3 rounded-full ${
                  getActiveConnection()?.status === 'connected' ? 'bg-green-500' :
                  getActiveConnection()?.status === 'connecting' ? 'bg-yellow-500' :
                  getActiveConnection()?.status === 'error' ? 'bg-red-500' : 'bg-gray-500'
                }`} />
                <span className="text-sm text-gray-300">
                  {terminalTabs.find(t => t.id === activeTerminalTab)?.hostName}
                </span>
                {getActiveConnection()?.status === 'error' && (
                  <button
                    className="px-3 py-1 text-xs bg-primary-600 hover:bg-primary-700 rounded text-white"
                    onClick={() => handleReconnectTerminalTab(activeTerminalTab)}
                  >
                    重连
                  </button>
                )}
              </div>
              <div className="text-xs text-gray-500">
                {getActiveConnection()?.status === 'connected' ? '已连接' :
                 getActiveConnection()?.status === 'connecting' ? '连接中' :
                 getActiveConnection()?.status === 'error' ? '连接错误' : '已断开'}
              </div>
            </div>
            
            {/* 终端视图容器 */}
            <div className="flex-1 relative">
              {terminalTabs.map(tab => (
                <div
                  key={tab.id}
                  className={`absolute inset-0 ${activeTerminalTab === tab.id ? 'block' : 'hidden'}`}
                >
                  <TerminalView
                    connectionId={tab.connectionId}
                    connection={connections.find(c => c.id === tab.connectionId)}
                  />
                </div>
              ))}
            </div>
          </div>
          
          {/* 无活动终端时的显示 */}
          <div className={`h-full flex items-center justify-center text-gray-500 ${activeTab === 'terminal' && !activeTerminalTab ? 'block' : 'hidden'}`}>
            <div className="text-center">
              <div className="text-4xl mb-4">🔌</div>
              <h3 className="text-xl font-medium mb-2">无活动终端</h3>
              <p className="text-gray-400">请从主机管理连接一个主机</p>
            </div>
          </div>
          
          {activeTab === 'settings' && terminalConfig && appConfig && (
            <SettingsPanel
              terminalConfig={terminalConfig}
              shortcuts={shortcuts}
              appConfig={appConfig}
              onUpdateTerminalConfig={handleUpdateTerminalConfig}
              onUpdateShortcuts={handleUpdateShortcuts}
              onUpdateAppConfig={handleUpdateAppConfig}
            />
          )}
        </div>
      </main>

      {/* Status Bar */}
      <footer className="bg-gray-800 border-t border-gray-700 px-6 py-2 text-sm text-gray-400">
        <div className="flex items-center justify-between">
          <div>
            {activeTab === 'terminal' && activeTerminalTab && (
              <span>
                {terminalTabs.find(t => t.id === activeTerminalTab)?.hostName} • 
                {getActiveConnection()?.status === 'connected' ? ' 已连接' :
                 getActiveConnection()?.status === 'connecting' ? ' 连接中' :
                 getActiveConnection()?.status === 'error' ? ' 错误' : ' 已断开'}
              </span>
            )}
            {activeTab === 'settings' && (
              <span>设置</span>
            )}
            {activeTab === 'hosts' && (
              <span>主机管理</span>
            )}
          </div>
          <div className="flex items-center space-x-4">
            <span>主机: {hosts.length}</span>
            <span>连接: {connections.filter(c => c.status === 'connected').length}</span>
            <span>标签页: {terminalTabs.length}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

function App(): React.ReactElement {
  return <AppContent />
}

export default App