import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { HostManager } from './HostManager'
import { TerminalView } from './TerminalView'
import { SettingsPanel } from './SettingsPanel'
import { FileManager } from './FileManager'
import ResourceMonitor from './ResourceMonitor'
import { useLocale } from '../LocaleContext'
import {
  HostConfig,
  ConnectionInstance,
  TerminalConfig,
  AppConfig
} from '../../../shared/types'
import { getThemeColors, ThemeColors, withAlpha } from '../../../shared/terminal-themes'

interface MergedLayoutProps {
  hosts: HostConfig[]
  connections: ConnectionInstance[]
  terminalTabs: TerminalTab[]
  activeTerminalTab: string | null
  terminalConfig: TerminalConfig | null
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
  onUpdateAppConfig
}: MergedLayoutProps): React.ReactElement {
  const { t } = useLocale()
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
    command: 'terminal:searchHistory'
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

  // 处理键盘快捷键（仅固定快捷键，不拦截文本框的Cmd+C/V/A等）
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement
      if (!activeElement) return

      // 判断是不是普通文本框/输入框（非 xterm 的 textarea）
      const isNormalInputFocused =
        (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA') &&
        !activeElement.closest('.xterm') &&
        !(activeElement as HTMLElement).classList.contains('xterm-helper-textarea')

      if (isNormalInputFocused) {
        // 在普通文本框中只拦截极少量的全局快捷键，其余全部放行（保护Cmd+C/V/A等）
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

      // === 终端/主窗口区域的快捷键 ===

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

      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault()
        setIsHostManagerOpen(true)
        return
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'w' && activeTerminalTab) {
        e.preventDefault()
        onCloseTerminalTab(activeTerminalTab)
        return
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'f' && getActiveConnection()) {
        e.preventDefault()
        setIsFileManagerOpen((prev) => !prev)
        return
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        setShortcutAction({
          id: Date.now(),
          command: 'terminal:searchHistory'
        })
        return
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Tab' && terminalTabs.length > 1) {
        e.preventDefault()
        if (e.shiftKey) {
          onPreviousTerminalTab()
        } else {
          onNextTerminalTab()
        }
        return
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    activeTerminalTab,
    terminalTabs,
    onReconnectTerminalTab,
    onCloseTerminalTab,
    onNextTerminalTab,
    onPreviousTerminalTab
  ])

  // 从终端主题计算全局 UI 配色
  const tc: ThemeColors = useMemo(() => {
    const theme = terminalConfig?.theme
    if (!theme) return getThemeColors({ name:'Default',foreground:'#657b83',background:'#fdf6e3',cursor:'#657b83',selection:'#93a1a1',selectionForeground:'#fdf6e3',black:'#073642',red:'#dc322f',green:'#859900',yellow:'#b58900',blue:'#268bd2',magenta:'#d33682',cyan:'#2aa198',white:'#eee8d5',brightBlack:'#002b36',brightRed:'#cb4b16',brightGreen:'#586e75',brightYellow:'#657b83',brightBlue:'#839496',brightMagenta:'#6c71c4',brightCyan:'#93a1a1',brightWhite:'#fdf6e3' })
    return getThemeColors(theme)
  }, [terminalConfig?.theme])

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center" style={{ backgroundColor: tc.bg, color: tc.text }}>
        <div className="text-center">
          <img 
            src="./logo.png" 
            alt="SCTerm Logo" 
            className="w-16 h-16 rounded-lg mx-auto mb-4"
          />
          <h1 className="text-2xl font-bold mb-2" style={{ color: tc.text }}>{t.app.title}</h1>
          <p style={{ color: tc.muted }}>{t.app.loading}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col" style={{ backgroundColor: tc.bg, color: tc.text }}>
      {/* Header */}
      <header className="border-b px-4 py-2" style={{ backgroundColor: tc.header, borderColor: tc.border }}>
        <div className="flex items-center justify-between min-h-10">
          <div className="flex items-center space-x-3 flex-shrink-0">
            <img 
              src="./logo.png" 
              alt="SCTerm Logo" 
              className="w-8 h-8 rounded-lg"
            />
            <h1 className="text-xl font-bold" style={{ color: tc.text }}>SCTerm</h1>
          </div>

          {/* 终端标签页导航 */}
          {terminalTabs.length > 0 && (
            <div className="flex-1 mx-4 min-w-0 relative">
              <div className="flex space-x-1 overflow-x-auto scrollbar-hide">
                {terminalTabs.map((tab) => (
                  <div
                    key={tab.id}
                    className="flex items-center px-3 py-2 rounded-t-lg border-t border-x transition-colors flex-shrink-0 relative"
                    style={{
                      maxWidth: '180px',
                      minWidth: '100px',
                      flex: '0 0 auto',
                      backgroundColor: activeTerminalTab === tab.id ? tc.bg : tc.surface,
                      borderColor: tc.border,
                      borderBottomColor: activeTerminalTab === tab.id ? tc.bg : tc.border,
                      cursor: activeTerminalTab === tab.id ? 'default' : 'pointer'
                    }}
                    onClick={() => onSwitchTerminalTab(tab.id)}
                  >
                    {activeTerminalTab === tab.id && (
                      <div className="absolute bottom-0 left-3 right-3 h-0.5 rounded-t" style={{ backgroundColor: tc.accent }} />
                    )}
                    {/* 合并连接状态灯和重连按钮 */}
                    {(tab.status === 'disconnected' || tab.status === 'error') ? (
                      <button
                        className="w-4 h-4 flex items-center justify-center rounded-full mr-2 flex-shrink-0 transition-colors"
                        style={{ backgroundColor: '#dc2626' }}
                        onClick={(e) => {
                          e.stopPropagation()
                          onReconnectTerminalTab(tab.id)
                        }}
                        title={t.tab.reconnect}
                      >
                        <span className="text-xs text-white">↻</span>
                      </button>
                    ) : (
                      <span
                        className="w-3 h-3 rounded-full mr-2 flex-shrink-0 border"
                        style={{
                          backgroundColor:
                            tab.status === 'connected' ? '#22c55e' :
                            tab.status === 'connecting' ? '#eab308' :
                            '#9ca3af',
                          borderColor: tab.status === 'connected' ? '#16a34a' : tab.status === 'connecting' ? '#ca8a04' : '#6b7280'
                        }}
                      />
                    )}
                    <span className="text-xs whitespace-nowrap overflow-hidden text-ellipsis flex-1 min-w-0" style={{ color: tc.text, fontWeight: activeTerminalTab === tab.id ? 600 : 400 }}>
                      {tab.title}
                    </span>
                    <button
                      className="flex-shrink-0 text-xs hover:opacity-80"
                      style={{ color: tc.muted }}
                      onClick={(e) => {
                        e.stopPropagation()
                        onCloseTerminalTab(tab.id)
                      }}
                      title={t.tab.closeTab}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              {/* 滚动阴影指示器 */}
              <div className="absolute right-0 top-0 bottom-0 w-4 pointer-events-none" style={{ background: `linear-gradient(to left, ${tc.header}, transparent)` }}></div>
            </div>
          )}

            <nav className="flex space-x-2 flex-shrink-0">
            <button
              className="px-3 py-1.5 rounded-lg font-medium transition-colors text-sm"
              style={{
                backgroundColor: isHostManagerOpen ? tc.accent : 'transparent',
                color: isHostManagerOpen ? '#fff' : tc.muted
              }}
              onClick={() => setIsHostManagerOpen(!isHostManagerOpen)}
            >
              {t.nav.hostManager}
            </button>
            <button
              className="px-3 py-1.5 rounded-lg font-medium transition-colors text-sm"
              style={{
                backgroundColor: isSettingsOpen ? tc.accent : 'transparent',
                color: isSettingsOpen ? '#fff' : tc.muted
              }}
              onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            >
              {t.nav.settings}
            </button>
            <button
              className="px-3 py-1.5 rounded-lg font-medium transition-colors text-sm"
              style={{
                backgroundColor: isFileManagerOpen ? tc.accent : 'transparent',
                color: isFileManagerOpen ? '#fff' : tc.muted,
                opacity: getActiveConnection() ? 1 : 0.4
              }}
              onClick={() => {
                setIsFileManagerOpen(!isFileManagerOpen)
              }}
              disabled={!getActiveConnection()}
            >
              {t.nav.fileManager}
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
                      onShortcutActionConsumed={() => setShortcutAction(null)}
                      onCurrentPathChange={(path) => {
                        handlePathChange(tab.connectionId, path)
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

          {/* 无活动终端时的显示 */}
          {terminalTabs.length === 0 && (
            <div className="h-full flex items-center justify-center" style={{ color: tc.subtle }}>
              <div className="text-center">
                <div className="text-4xl mb-4">🔌</div>
                <h3 className="text-xl font-medium mb-2" style={{ color: tc.text }}>{t.app.noTerminal}</h3>
                <p style={{ color: tc.muted }}>{t.app.noTerminalHint}</p>
                <button
                  className="mt-4 px-4 py-2 rounded text-white hover:opacity-90"
                  style={{ backgroundColor: tc.accent }}
                  onClick={() => setIsHostManagerOpen(true)}
                >
                  {t.app.openHostManager}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 右侧主机管理侧边栏弹窗 */}
        {isHostManagerOpen && (
          <div className="flex" style={{ width: `${hostManagerWidth}px`, borderLeft: `1px solid ${tc.border}` }}>
            {/* 拖拽手柄 */}
            <div
              className="w-2 cursor-col-resize transition-colors relative group z-10"
              style={{ backgroundColor: tc.surface }}
              onMouseDown={startHostManagerDrag}
              title="拖动调整宽度"
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-0.5 h-12 rounded-full group-hover:opacity-100" style={{ backgroundColor: withAlpha(tc.accent, 0.4), opacity: 0.6 }}></div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto" style={{ backgroundColor: tc.bg }}>
              <HostManager
                hosts={hosts}
                onCreateHost={onCreateHost}
                onUpdateHost={onUpdateHost}
                onDeleteHost={onDeleteHost}
                onConnect={handleConnectHost}
                onRefresh={onRefreshHosts}
                themeColors={tc}
              />
            </div>
          </div>
        )}

        {/* 右侧文件管理器侧边栏弹窗 */}
        {isFileManagerOpen && getActiveConnection() && (
          <div className="flex" style={{ width: `${fileManagerWidth}px`, borderLeft: `1px solid ${tc.border}` }}>
            {/* 拖拽手柄 */}
            <div
              className="w-2 cursor-col-resize transition-colors relative group z-10"
              style={{ backgroundColor: tc.surface }}
              onMouseDown={startFileManagerDrag}
              title="拖动调整宽度"
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-0.5 h-12 rounded-full group-hover:opacity-100" style={{ backgroundColor: withAlpha(tc.accent, 0.4), opacity: 0.6 }}></div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto" style={{ backgroundColor: tc.bg }}>
              <FileManager
                connectionId={getActiveConnection()!.id}
                onClose={() => setIsFileManagerOpen(false)}
                currentPath={fileManagerCurrentPath}
                onPathChange={setFileManagerCurrentPath}
                themeColors={tc}
              />
            </div>
          </div>
        )}
      </main>

      {/* 设置面板模态框 */}
      {isSettingsOpen && terminalConfig && appConfig && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto m-4" style={{ backgroundColor: tc.header }}>
            <div className="p-4 border-b" style={{ borderColor: tc.border }}>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium" style={{ color: tc.text }}>{t.settings.title}</h3>
                <button
                  style={{ color: tc.muted }}
                  onClick={() => setIsSettingsOpen(false)}
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-4">
              <SettingsPanel
                terminalConfig={terminalConfig}
                appConfig={appConfig}
                onUpdateTerminalConfig={onUpdateTerminalConfig}
                onUpdateAppConfig={onUpdateAppConfig}
              />
            </div>
          </div>
        </div>
      )}

      {/* Status Bar */}
      <footer className="border-t px-6 py-2 text-sm" style={{ backgroundColor: tc.header, borderColor: tc.border, color: tc.muted }}>
        <div className="flex items-center justify-between">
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
