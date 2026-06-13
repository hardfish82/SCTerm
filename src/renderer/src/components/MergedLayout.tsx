import React, { useState, useCallback, useEffect, useRef } from 'react'
import { HostManager } from './HostManager'
import { TerminalView } from './TerminalView'
import { SettingsPanel } from './SettingsPanel'
import { FileManager } from './FileManager'
import ResourceMonitor from './ResourceMonitor'
import {
  HostConfig,
  ConnectionInstance,
  TerminalConfig,
  ShortcutConfig,
  AppConfig
} from '../../../shared/types'

interface MergedLayoutProps {
  hosts: HostConfig[]
  connections: ConnectionInstance[]
  terminalTabs: TerminalTab[]
  activeTerminalTab: string | null
  terminalConfig: TerminalConfig | null
  shortcuts: ShortcutConfig[]
  appConfig: AppConfig | null
  isLoading: boolean
  onCloseTerminalTab: (tabId: string) => void
  onReconnectTerminalTab: (tabId: string) => void
  onSwitchTerminalTab: (tabId: string) => void
  onNextTerminalTab: () => void
  onPreviousTerminalTab: () => void
  onCreateHost: (hostData: Omit<HostConfig, 'id' | 'createdAt' | 'updatedAt' | 'tags'>) => void
  onUpdateHost: (hostData: HostConfig) => void
  onDeleteHost: (hostId: string) => void
  onConnect: (hostId: string) => void
  onRefreshHosts: () => void
  onUpdateTerminalConfig: (config: Partial<TerminalConfig>) => void
  onUpdateShortcuts: (shortcuts: ShortcutConfig[]) => void
  onUpdateAppConfig: (config: Partial<AppConfig>) => void
}

interface TerminalTab {
  id: string
  connectionId: string
  title: string
  hostName: string
  status: ConnectionInstance['status']
}

function MergedLayoutComponent({
  hosts,
  connections,
  terminalTabs,
  activeTerminalTab,
  terminalConfig,
  shortcuts,
  appConfig,
  isLoading,
  onCloseTerminalTab,
  onReconnectTerminalTab,
  onSwitchTerminalTab,
  onNextTerminalTab,
  onPreviousTerminalTab,
  onCreateHost,
  onUpdateHost,
  onDeleteHost,
  onConnect,
  onRefreshHosts,
  onUpdateTerminalConfig,
  onUpdateShortcuts,
  onUpdateAppConfig
}: MergedLayoutProps): React.ReactElement {
  const [isHostManagerOpen, setIsHostManagerOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isFileManagerOpen, setIsFileManagerOpen] = useState(false)
  const [hostManagerWidth, setHostManagerWidth] = useState<number>(600) // 默认600px，确保完整显示文件属性（修改时间、权限等）
  const [fileManagerWidth, setFileManagerWidth] = useState<number>(600) // 默认600px，确保完整显示文件属性（修改时间、权限等）

  // 切换侧边栏时重置宽度（可选功能，这里先注释掉）
  // useEffect(() => {
  //   if (!isHostManagerOpen) {
  //     setHostManagerWidth(600)
  //   }
  // }, [isHostManagerOpen])

  // useEffect(() => {
  //   if (!isFileManagerOpen) {
  //     setFileManagerWidth(600)
  //   }
  // }, [isFileManagerOpen])
  const [isDraggingHostManager, setIsDraggingHostManager] = useState(false)
  const [isDraggingFileManager, setIsDraggingFileManager] = useState(false)
  const [fileManagerCurrentPath, setFileManagerCurrentPath] = useState<string>('.')
  const [shortcutAction, setShortcutAction] = useState<{
    id: number
    command: 'terminal:copy' | 'terminal:paste' | 'terminal:clear' | 'terminal:find'
  } | null>(null)
  // 存储每个连接的当前路径
  const [connectionPaths, setConnectionPaths] = useState<Record<string, string>>({})
  
  // 拖拽手柄引用
  const dragStartXRef = useRef<number>(0)
  const dragStartWidthRef = useRef<number>(0)

  // 从本地存储加载宽度设置
  useEffect(() => {
    const savedHostManagerWidth = localStorage.getItem('hostManagerWidth')
    const savedFileManagerWidth = localStorage.getItem('fileManagerWidth')
    
    if (savedHostManagerWidth) {
      const width = parseInt(savedHostManagerWidth, 10)
      if (!isNaN(width) && width >= 200 && width <= 1200) {
        setHostManagerWidth(width)
      }
    }
    
    if (savedFileManagerWidth) {
      const width = parseInt(savedFileManagerWidth, 10)
      if (!isNaN(width) && width >= 200 && width <= 1200) {
        setFileManagerWidth(width)
      }
    }
  }, [])

  // 保存宽度设置到本地存储
  const saveWidthToLocalStorage = useCallback((type: 'hostManager' | 'fileManager', width: number) => {
    localStorage.setItem(`${type}Width`, width.toString())
  }, [])

  // 监听宽度变化并保存
  useEffect(() => {
    if (hostManagerWidth !== 600) {
      saveWidthToLocalStorage('hostManager', hostManagerWidth)
    }
  }, [hostManagerWidth, saveWidthToLocalStorage])

  useEffect(() => {
    if (fileManagerWidth !== 600) {
      saveWidthToLocalStorage('fileManager', fileManagerWidth)
    }
  }, [fileManagerWidth, saveWidthToLocalStorage])

  // 获取当前活动连接
  const getActiveConnection = () => {
    if (!activeTerminalTab) {
      return null
    }
    const tab = terminalTabs.find((t) => t.id === activeTerminalTab)
    if (!tab) {
      return null
    }
    return connections.find((c) => c.id === tab.connectionId)
  }

  // 处理路径更新（从终端cd命令回调）
  const handlePathChange = useCallback((connectionId: string, path: string) => {
    console.log('[MergedLayout] handlePathChange (来自终端):', { connectionId, path })
    
    // 存储连接路径
    setConnectionPaths(prev => {
      const storedPath = prev[connectionId]
      if (storedPath === path) {
        console.log('[MergedLayout] 连接路径未变化，跳过存储:', connectionId)
        return prev
      }
      console.log('[MergedLayout] 存储连接路径:', connectionId, '->', path)
      return {
        ...prev,
        [connectionId]: path
      }
    })
    
    // 如果文件管理器是打开的，且是当前活动连接，则更新fileManagerCurrentPath
    const activeConnection = getActiveConnection()
    if (isFileManagerOpen && activeConnection && activeConnection.id === connectionId) {
      console.log('[MergedLayout] 检查是否更新文件管理器路径:', {
        newPath: path,
        currentPath: fileManagerCurrentPath,
        connectionMatch: true
      })
      
      // 只要路径不同就更新，现在是单向同步：终端更新文件管理器，但文件管理器导航不影响终端
      if (fileManagerCurrentPath !== path) {
        console.log('[MergedLayout] 更新文件管理器路径:', path)
        setFileManagerCurrentPath(path)
      } else {
        console.log('[MergedLayout] 文件管理器路径未变化，跳过更新')
      }
    }
  }, [isFileManagerOpen, fileManagerCurrentPath])

  // 当文件管理器打开时，使用当前连接存储的路径
  useEffect(() => {
    if (isFileManagerOpen) {
      const activeConnection = getActiveConnection()
      if (activeConnection) {
        const storedPath = connectionPaths[activeConnection.id]
        if (storedPath && storedPath !== fileManagerCurrentPath) {
          console.log('[MergedLayout] 初始化文件管理器路径为存储路径:', storedPath)
          setFileManagerCurrentPath(storedPath)
        }
      }
    }
  }, [isFileManagerOpen, connectionPaths, fileManagerCurrentPath])

  // 主机管理器拖拽处理函数
  const startHostManagerDrag = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDraggingHostManager(true)
    dragStartXRef.current = e.clientX
    dragStartWidthRef.current = hostManagerWidth
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [hostManagerWidth])

  // 文件管理器拖拽处理函数
  const startFileManagerDrag = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDraggingFileManager(true)
    dragStartXRef.current = e.clientX
    dragStartWidthRef.current = fileManagerWidth
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [fileManagerWidth])

  // 停止拖拽
  const stopDragging = useCallback(() => {
    setIsDraggingHostManager(false)
    setIsDraggingFileManager(false)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }, [])

    // 处理全局拖拽
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingHostManager) {
        const deltaX = e.clientX - dragStartXRef.current
        const newWidth = Math.max(300, Math.min(1200, dragStartWidthRef.current - deltaX))
        setHostManagerWidth(newWidth)
      } else if (isDraggingFileManager) {
        const deltaX = e.clientX - dragStartXRef.current
        const newWidth = Math.max(300, Math.min(1200, dragStartWidthRef.current - deltaX))
        setFileManagerWidth(newWidth)
      }
    }

    const handleMouseUp = () => {
      stopDragging()
    }

    if (isDraggingHostManager || isDraggingFileManager) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      
      return () => {
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
      }
    }

    return undefined
  }, [isDraggingHostManager, isDraggingFileManager, stopDragging])

  // 处理连接主机
  const handleConnectHost = useCallback(
    (hostId: string) => {
      onConnect(hostId)
      setIsHostManagerOpen(false)
    },
    [onConnect]
  )

  const formatKeyboardEvent = useCallback((e: KeyboardEvent): string => {
    const keys: string[] = []

    if (e.metaKey || e.ctrlKey) {
      keys.push('CmdOrCtrl')
    }

    if (e.altKey) {
      keys.push('Alt')
    }

    if (e.shiftKey) {
      keys.push('Shift')
    }

    const normalizedKey =
      e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key

    if (!['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) {
      keys.push(normalizedKey)
    }

    return keys.join('+')
  }, [])

  const triggerTerminalShortcut = useCallback(
    (command: 'terminal:copy' | 'terminal:paste' | 'terminal:clear' | 'terminal:find') => {
      setShortcutAction({
        id: Date.now(),
        command
      })
    },
    []
  )

  // 处理键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement
      const isNormalInputFocused =
        activeElement &&
        (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')

      if (isNormalInputFocused) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'h') {
          e.preventDefault()
          setIsHostManagerOpen((prev) => !prev)
          return
        }

        if ((e.ctrlKey || e.metaKey) && e.key === ',') {
          e.preventDefault()
          setIsSettingsOpen(true)
          return
        }

        return
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'h') {
        e.preventDefault()
        setIsHostManagerOpen((prev) => !prev)
        return
      }

      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault()
        setIsSettingsOpen(true)
        return
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'r' && activeTerminalTab) {
        e.preventDefault()
        onReconnectTerminalTab(activeTerminalTab)
        return
      }

      const matchedShortcut = shortcuts.find((shortcut) => shortcut.key === formatKeyboardEvent(e))
      if (!matchedShortcut) {
        return
      }

      e.preventDefault()

      switch (matchedShortcut.command) {
        case 'connection:new':
          setIsHostManagerOpen(true)
          break
        case 'tab:close':
          if (activeTerminalTab) {
            onCloseTerminalTab(activeTerminalTab)
          }
          break
        case 'tab:next':
          if (terminalTabs.length > 1) {
            onNextTerminalTab()
          }
          break
        case 'tab:previous':
          if (terminalTabs.length > 1) {
            onPreviousTerminalTab()
          }
          break
        case 'terminal:copy':
        case 'terminal:paste':
        case 'terminal:clear':
        case 'terminal:find':
          if (activeTerminalTab) {
            triggerTerminalShortcut(matchedShortcut.command)
          }
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    activeTerminalTab,
    terminalTabs,
    shortcuts,
    formatKeyboardEvent,
    onReconnectTerminalTab,
    onCloseTerminalTab,
    onNextTerminalTab,
    onPreviousTerminalTab,
    triggerTerminalShortcut
  ])

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <img 
            src="./logo.png" 
            alt="SCTerm Logo" 
            className="w-16 h-16 rounded-lg mx-auto mb-4"
          />
          <h1 className="text-2xl font-bold text-white mb-2">SCTerm</h1>
          <p className="text-gray-400">加载中...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-gray-900">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 px-4 py-2">
        <div className="flex items-center justify-between min-h-10">
          <div className="flex items-center space-x-3 flex-shrink-0">
            <img 
              src="./logo.png" 
              alt="SCTerm Logo" 
              className="w-8 h-8 rounded-lg"
            />
            <h1 className="text-xl font-bold text-white">SCTerm</h1>
          </div>

          {/* 终端标签页导航 */}
          {terminalTabs.length > 0 && (
            <div className="flex-1 mx-4 min-w-0 relative">
              <div className="flex space-x-1 overflow-x-auto scrollbar-hide">
                {terminalTabs.map((tab) => (
                  <div
                    key={tab.id}
                    className={`flex items-center px-3 py-2 rounded-t-lg border-t border-x border-gray-700 transition-colors flex-shrink-0 ${
                      activeTerminalTab === tab.id
                        ? 'bg-gray-900 border-b-0'
                        : 'bg-gray-800 hover:bg-gray-700 cursor-pointer'
                    }`}
                    style={{
                      maxWidth: '180px',
                      minWidth: '100px',
                      flex: '0 0 auto'
                    }}
                    onClick={() => onSwitchTerminalTab(tab.id)}
                  >
                    {/* 合并连接状态灯和重连按钮 */}
                    {(tab.status === 'disconnected' || tab.status === 'error') ? (
                      <button
                        className="w-4 h-4 flex items-center justify-center rounded-full mr-2 flex-shrink-0 bg-red-500 hover:bg-blue-500 transition-colors"
                        onClick={(e) => {
                          e.stopPropagation()
                          onReconnectTerminalTab(tab.id)
                        }}
                        title="重新连接"
                      >
                        <span className="text-xs text-white">↻</span>
                      </button>
                    ) : (
                      <div
                        className={`w-2 h-2 rounded-full mr-2 flex-shrink-0 ${
                          tab.status === 'connected'
                            ? 'bg-green-500'
                            : tab.status === 'connecting'
                              ? 'bg-yellow-500'
                              : 'bg-gray-500'
                        }`}
                      />
                    )}
                    <span className="text-xs text-gray-300 whitespace-nowrap overflow-hidden text-ellipsis flex-1 min-w-0">
                      {tab.title}
                    </span>
                    <button
                      className="text-gray-400 hover:text-red-400 flex-shrink-0 text-xs"
                      onClick={(e) => {
                        e.stopPropagation()
                        onCloseTerminalTab(tab.id)
                      }}
                      title="关闭标签页"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              {/* 滚动阴影指示器 */}
              <div className="absolute right-0 top-0 bottom-0 w-4 bg-gradient-to-l from-gray-800 to-transparent pointer-events-none"></div>
            </div>
          )}

            <nav className="flex space-x-2 flex-shrink-0">
            <button
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors text-sm ${
                isHostManagerOpen
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              onClick={() => setIsHostManagerOpen(!isHostManagerOpen)}
            >
              主机管理
            </button>
            <button
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors text-sm ${
                isSettingsOpen
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            >
              设置
            </button>
            <button
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors text-sm ${
                isFileManagerOpen
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              onClick={() => {
                console.log('文件管理按钮被点击')
                console.log('当前isFileManagerOpen:', isFileManagerOpen)
                console.log('当前连接状态:', getActiveConnection())
                setIsFileManagerOpen(!isFileManagerOpen)
              }}
              disabled={!getActiveConnection()}
            >
              文件管理
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden">
        {/* 左侧内容区域 - 始终显示终端 */}
        <div className="flex-1 overflow-hidden">
            {/* 终端视图 */}
            <div className="h-full flex flex-col">
              {/* 终端视图容器 */}
              <div className="flex-1 relative">
                {terminalTabs.map((tab) => (
                  <div
                    key={tab.id}
                    className={`absolute inset-0 ${activeTerminalTab === tab.id ? 'block' : 'hidden'}`}
                  >
                    <TerminalView
                      connectionId={tab.connectionId}
                      connection={connections.find((c) => c.id === tab.connectionId)}
                      isVisible={activeTerminalTab === tab.id}
                      terminalConfig={terminalConfig}
                      shortcutAction={shortcutAction}
                      onCurrentPathChange={(path) => {
                        console.log('[MergedLayout] TerminalView onCurrentPathChange callback called:', {
                          connectionId: tab.connectionId,
                          path
                        })
                        // 使用新的handlePathChange函数来处理路径更新
                        handlePathChange(tab.connectionId, path)
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

          {/* 无活动终端时的显示 */}
          {terminalTabs.length === 0 && (
            <div className="h-full flex items-center justify-center text-gray-500">
              <div className="text-center">
                <div className="text-4xl mb-4">🔌</div>
                <h3 className="text-xl font-medium mb-2">无活动终端</h3>
                <p className="text-gray-400">点击"主机管理"按钮连接一个主机</p>
                <button
                  className="mt-4 px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded text-white"
                  onClick={() => setIsHostManagerOpen(true)}
                >
                  打开主机管理
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 右侧主机管理侧边栏弹窗 */}
        {isHostManagerOpen && (
          <div className="flex" style={{ width: `${hostManagerWidth}px` }}>
            {/* 拖拽手柄 */}
            <div
              className="w-2 cursor-col-resize hover:bg-primary-500 bg-gray-700 transition-colors relative group z-10"
              onMouseDown={startHostManagerDrag}
              title="拖动调整宽度"
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-0.5 h-12 bg-gray-500 rounded-full group-hover:bg-primary-400"></div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-gray-900">
              <HostManager
                hosts={hosts}
                onCreateHost={onCreateHost}
                onUpdateHost={onUpdateHost}
                onDeleteHost={onDeleteHost}
                onConnect={handleConnectHost}
                onRefresh={onRefreshHosts}
              />
            </div>
          </div>
        )}

        {/* 右侧文件管理器侧边栏弹窗 */}
        {isFileManagerOpen && getActiveConnection() && (
          <div className="flex" style={{ width: `${fileManagerWidth}px` }}>
            {/* 拖拽手柄 */}
            <div
              className="w-2 cursor-col-resize hover:bg-primary-500 bg-gray-700 transition-colors relative group z-10"
              onMouseDown={startFileManagerDrag}
              title="拖动调整宽度"
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-0.5 h-12 bg-gray-500 rounded-full group-hover:bg-primary-400"></div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-gray-900">
              <FileManager
                connectionId={getActiveConnection()!.id}
                onClose={() => setIsFileManagerOpen(false)}
                currentPath={fileManagerCurrentPath}
                onPathChange={setFileManagerCurrentPath}
              />
            </div>
          </div>
        )}
      </main>

      {/* 设置面板模态框 */}
      {isSettingsOpen && terminalConfig && appConfig && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto m-4">
            <div className="p-4 border-b border-gray-700">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-white">设置</h3>
                <button
                  className="text-gray-400 hover:text-white"
                  onClick={() => setIsSettingsOpen(false)}
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-4">
              <SettingsPanel
                terminalConfig={terminalConfig}
                shortcuts={shortcuts}
                appConfig={appConfig}
                onUpdateTerminalConfig={onUpdateTerminalConfig}
                onUpdateShortcuts={onUpdateShortcuts}
                onUpdateAppConfig={onUpdateAppConfig}
              />
            </div>
          </div>
        </div>
      )}

      {/* Status Bar */}
      <footer className="bg-gray-800 border-t border-gray-700 px-6 py-2 text-sm text-gray-400">
        <div className="flex items-center justify-between">
          {/* <div>
            {isHostManagerOpen && <span>主机管理</span>}
            {isSettingsOpen && <span>设置</span>}
            {!isHostManagerOpen && !isSettingsOpen && <span>终端</span>}
          </div> */}
          <div className="flex items-center">
            <ResourceMonitor
              metrics={getActiveConnection()?.resourceMetrics}
              isLoading={getActiveConnection()?.status === 'connecting'}
            />
          </div>
        </div>
      </footer>
    </div>
  )
}

export const MergedLayout = React.memo(MergedLayoutComponent)
