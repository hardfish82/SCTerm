import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { HostManager } from './HostManager'
import { TerminalView } from './TerminalView'
import { SettingsPanel } from './SettingsPanel'
import { FileManager } from './FileManager'
import ResourceMonitor from './ResourceMonitor'
import { useLocale } from '../LocaleContext'
import {
  CreateHostInput,
  HostConfig,
  ConnectionInstance,
  TerminalConfig,
  AppConfig
} from '../../../shared/types'
import { DEFAULT_TERMINAL_THEME, getThemeColors, ThemeColors, withAlpha } from '../../../shared/terminal-themes'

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
  onDuplicateTerminalTab: (tabId: string) => void
  onSwitchTerminalTab: (tabId: string) => void
  onNextTerminalTab: () => void
  onPreviousTerminalTab: () => void
  onReorderTerminalTabs: (fromIndex: number, toIndex: number) => void
  onCreateHost: (hostData: CreateHostInput) => void
  onUpdateHost: (hostData: HostConfig) => void
  onDeleteHost: (hostId: string) => void
  onReorderHosts: (orderedIds: string[]) => void
  onConnect: (hostId: string) => void
  onRefreshHosts: () => void
  onUpdateTerminalConfig: (config: Partial<TerminalConfig>) => void
  onUpdateAppConfig: (config: Partial<AppConfig>) => void
}

interface TerminalTab {
  id: string
  hostId: string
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
  onDuplicateTerminalTab,
  onSwitchTerminalTab,
  onNextTerminalTab,
  onPreviousTerminalTab,
  onReorderTerminalTabs,
  onCreateHost,
  onUpdateHost,
  onDeleteHost,
  onReorderHosts,
  onConnect,
  onRefreshHosts,
  onUpdateTerminalConfig,
  onUpdateAppConfig
}: MergedLayoutProps): React.ReactElement {
  const { t } = useLocale()
  const [isHostManagerOpen, setIsHostManagerOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isFileManagerOpen, setIsFileManagerOpen] = useState(false)
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false)
  const [draggingTabIndex, setDraggingTabIndex] = useState<number | null>(null)
  const [dragOverTabIndex, setDragOverTabIndex] = useState<number | null>(null)
  const [tabContextMenu, setTabContextMenu] = useState<{
    tabId: string
    x: number
    y: number
  } | null>(null)
  const toolsMenuCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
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
    command: 'terminal:searchHistory' | 'terminal:searchContent'
  } | null>(null)
  // 存储每个连接的当前路径
  const [connectionPaths, setConnectionPaths] = useState<Record<string, string>>({})
  
  // 拖拽手柄引用
  const dragStartXRef = useRef<number>(0)
  const dragStartWidthRef = useRef<number>(0)

  // 点击页面其他位置关闭页签右键菜单
  useEffect(() => {
    if (!tabContextMenu) return
    const handleClose = () => setTabContextMenu(null)
    window.addEventListener('click', handleClose)
    window.addEventListener('contextmenu', handleClose)
    return () => {
      window.removeEventListener('click', handleClose)
      window.removeEventListener('contextmenu', handleClose)
    }
  }, [tabContextMenu])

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

  // 当文件管理器打开或切换活动标签时，使用当前连接存储的路径
  useEffect(() => {
    if (isFileManagerOpen) {
      const activeConnection = getActiveConnection()
      if (activeConnection) {
        const storedPath = connectionPaths[activeConnection.id]
        if (storedPath) {
          setFileManagerCurrentPath((prev) => (prev === storedPath ? prev : storedPath))
        }
      }
    }
  }, [isFileManagerOpen, activeTerminalTab, connectionPaths])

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

      if ((e.ctrlKey || e.metaKey) && e.key === 'f' && activeTerminalTab) {
        e.preventDefault()
        setShortcutAction({
          id: Date.now(),
          command: 'terminal:searchContent'
        })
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
    return getThemeColors(terminalConfig?.theme || DEFAULT_TERMINAL_THEME)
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
      <header className="border-b px-3 py-1.5" style={{ backgroundColor: tc.header, borderColor: tc.border }}>
        <div className="flex items-center justify-between min-h-9 gap-2">
          <div className="flex items-center space-x-2 shrink-0">
            <img
              src="./logo.png"
              alt="SCTerm Logo"
              className="w-7 h-7 rounded-lg"
            />
            {terminalTabs.length === 0 && (
              <h1 className="text-lg font-bold" style={{ color: tc.text }}>SCTerm</h1>
            )}
          </div>

          {/* 终端标签页导航：支持超出自动压缩宽度 & 拖拽排序 */}
          {terminalTabs.length > 0 && (
            <div className="flex-1 min-w-0 relative">
              <div className="flex items-center space-x-1 overflow-x-auto scrollbar-hide">
                {terminalTabs.map((tab, index) => {
                  const isActive = activeTerminalTab === tab.id
                  const isDragOver = dragOverTabIndex === index && draggingTabIndex !== null && draggingTabIndex !== index
                  return (
                    <div
                      key={tab.id}
                      draggable
                      title={tab.title}
                      onDragStart={(e) => {
                        setDraggingTabIndex(index)
                        e.dataTransfer.effectAllowed = 'move'
                        e.dataTransfer.setData('text/plain', tab.id)
                      }}
                      onDragOver={(e) => {
                        e.preventDefault()
                        e.dataTransfer.dropEffect = 'move'
                        if (dragOverTabIndex !== index) {
                          setDragOverTabIndex(index)
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverTabIndex === index) {
                          setDragOverTabIndex(null)
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (draggingTabIndex !== null && draggingTabIndex !== index) {
                          onReorderTerminalTabs(draggingTabIndex, index)
                        }
                        setDraggingTabIndex(null)
                        setDragOverTabIndex(null)
                      }}
                      onDragEnd={() => {
                        setDraggingTabIndex(null)
                        setDragOverTabIndex(null)
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setTabContextMenu({ tabId: tab.id, x: e.clientX, y: e.clientY })
                      }}
                      className="group flex items-center px-2 py-1.5 rounded-t-lg border-t border-x transition-colors relative select-none"
                      style={{
                        flex: '1 1 160px',
                        maxWidth: '180px',
                        minWidth: '56px',
                        backgroundColor: isActive ? tc.bg : tc.surface,
                        borderColor: tc.border,
                        borderBottomColor: isActive ? tc.bg : tc.border,
                        boxShadow: isDragOver ? `inset 2px 0 0 0 ${tc.accent}` : undefined,
                        opacity: draggingTabIndex === index ? 0.5 : 1,
                        cursor: isActive ? 'grab' : 'pointer'
                      }}
                      onClick={() => onSwitchTerminalTab(tab.id)}
                    >
                      {isActive && (
                        <div className="absolute bottom-0 left-2 right-2 h-0.5 rounded-t" style={{ backgroundColor: tc.accent }} />
                      )}
                      {/* 合并连接状态灯和重连按钮 */}
                      {(tab.status === 'disconnected' || tab.status === 'error') ? (
                        <button
                          className="w-3.5 h-3.5 flex items-center justify-center rounded-full mr-1.5 shrink-0 transition-colors"
                          style={{ backgroundColor: '#dc2626' }}
                          onClick={(e) => {
                            e.stopPropagation()
                            onReconnectTerminalTab(tab.id)
                          }}
                          title={t.tab.reconnect}
                        >
                          <span className="text-[10px] text-white">↻</span>
                        </button>
                      ) : (
                        <span
                          className="w-2.5 h-2.5 rounded-full mr-1.5 shrink-0 border"
                          style={{
                            backgroundColor:
                              tab.status === 'connected' ? '#22c55e' :
                              tab.status === 'connecting' ? '#eab308' :
                              '#9ca3af',
                            borderColor: tab.status === 'connected' ? '#16a34a' : tab.status === 'connecting' ? '#ca8a04' : '#6b7280'
                          }}
                        />
                      )}
                      <span
                        className="text-xs whitespace-nowrap overflow-hidden text-ellipsis flex-1 min-w-0"
                        style={{ color: tc.text, fontWeight: isActive ? 600 : 400 }}
                      >
                        {tab.title}
                      </span>
                      <button
                        className="shrink-0 ml-1 opacity-0 group-hover:opacity-100 hover:opacity-80 transition-opacity"
                        style={{ color: tc.muted }}
                        onClick={(e) => {
                          e.stopPropagation()
                          onDuplicateTerminalTab(tab.id)
                        }}
                        title={t.tab.duplicateTab}
                        aria-label={t.tab.duplicateTab}
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </button>
                      <button
                        className="shrink-0 ml-1 text-xs hover:opacity-80"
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
                  )
                })}
              </div>
            </div>
          )}

          {/* 右侧可收起图标工具栏：默认仅显示一个紧凑触发图标，悬停后直接在顶栏原地横向展开 */}
          <nav
            className="flex items-center shrink-0 rounded-lg transition-all duration-200"
            style={{
              backgroundColor: isToolsMenuOpen ? tc.surface : 'transparent'
            }}
            onMouseEnter={() => {
              if (toolsMenuCloseTimerRef.current) {
                clearTimeout(toolsMenuCloseTimerRef.current)
                toolsMenuCloseTimerRef.current = null
              }
              setIsToolsMenuOpen(true)
            }}
            onMouseLeave={() => {
              toolsMenuCloseTimerRef.current = setTimeout(() => {
                setIsToolsMenuOpen(false)
              }, 200)
            }}
          >
            {isToolsMenuOpen ? (
              <div className="flex items-center space-x-0.5 px-1 py-0.5">
                {/* 主机管理图标 */}
                <button
                  className="w-7 h-7 flex items-center justify-center rounded-md transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: isHostManagerOpen ? tc.accent : 'transparent',
                    color: isHostManagerOpen ? '#fff' : tc.text
                  }}
                  onClick={() => setIsHostManagerOpen((prev) => !prev)}
                  title={t.nav.hostManager}
                  aria-label={t.nav.hostManager}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
                  </svg>
                </button>

                {/* 文件管理图标 */}
                <button
                  className="w-7 h-7 flex items-center justify-center rounded-md transition-colors hover:opacity-90 disabled:opacity-35"
                  style={{
                    backgroundColor: isFileManagerOpen ? tc.accent : 'transparent',
                    color: isFileManagerOpen ? '#fff' : tc.text
                  }}
                  onClick={() => setIsFileManagerOpen((prev) => !prev)}
                  disabled={!getActiveConnection()}
                  title={t.nav.fileManager}
                  aria-label={t.nav.fileManager}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                  </svg>
                </button>

                {/* 设置图标 */}
                <button
                  className="w-7 h-7 flex items-center justify-center rounded-md transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: isSettingsOpen ? tc.accent : 'transparent',
                    color: isSettingsOpen ? '#fff' : tc.text
                  }}
                  onClick={() => setIsSettingsOpen((prev) => !prev)}
                  title={t.nav.settings}
                  aria-label={t.nav.settings}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </button>
              </div>
            ) : (
              <div
                className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer relative"
                style={{
                  color: isHostManagerOpen || isFileManagerOpen || isSettingsOpen ? tc.accent : tc.muted
                }}
                title={t.nav.moreTools}
                aria-label={t.nav.moreTools}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                {(isHostManagerOpen || isFileManagerOpen) && (
                  <span
                    className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: tc.accent }}
                  />
                )}
              </div>
            )}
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
                <svg className="w-12 h-12 mx-auto mb-4" style={{ color: tc.muted }} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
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
                connectionHistory={appConfig?.connectionHistory}
                onCreateHost={onCreateHost}
                onUpdateHost={onUpdateHost}
                onDeleteHost={onDeleteHost}
                onReorderHosts={onReorderHosts}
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

      {/* 页签右键菜单 */}
      {tabContextMenu && (
        <div
          className="fixed z-50 min-w-[132px] py-1 rounded-lg border shadow-xl text-xs"
          style={{
            left: tabContextMenu.x,
            top: tabContextMenu.y,
            backgroundColor: tc.bg,
            borderColor: tc.border,
            color: tc.text
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="w-full text-left px-3 py-1.5 hover:opacity-80 flex items-center gap-2"
            onClick={() => {
              onDuplicateTerminalTab(tabContextMenu.tabId)
              setTabContextMenu(null)
            }}
          >
            <span>{t.tab.duplicateTab}</span>
          </button>
          <button
            className="w-full text-left px-3 py-1.5 hover:opacity-80 flex items-center gap-2"
            onClick={() => {
              onReconnectTerminalTab(tabContextMenu.tabId)
              setTabContextMenu(null)
            }}
          >
            <span>{t.tab.reconnect}</span>
          </button>
          <div className="my-1 border-t" style={{ borderColor: tc.border }} />
          <button
            className="w-full text-left px-3 py-1.5 hover:opacity-80 flex items-center gap-2"
            style={{ color: tc.danger }}
            onClick={() => {
              onCloseTerminalTab(tabContextMenu.tabId)
              setTabContextMenu(null)
            }}
          >
            <span>{t.tab.closeTab}</span>
          </button>
        </div>
      )}

      {/* 设置面板模态框 */}
      {isSettingsOpen && terminalConfig && appConfig && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div
            className="rounded-lg w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden m-4 border shadow-2xl"
            style={{ backgroundColor: tc.bg, borderColor: tc.border }}
          >
            <div className="px-4 py-3 border-b shrink-0" style={{ borderColor: tc.border, backgroundColor: tc.bg }}>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold" style={{ color: tc.text }}>{t.settings.title}</h3>
                <button
                  className="p-1 rounded hover:opacity-80"
                  style={{ color: tc.muted }}
                  onClick={() => setIsSettingsOpen(false)}
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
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
      <footer className="border-t px-4 py-1.5 text-xs" style={{ backgroundColor: tc.header, borderColor: tc.border, color: tc.muted }}>
        <div className="flex items-center w-full min-w-0">
          <ResourceMonitor
            metrics={getActiveConnection()?.resourceMetrics}
            isLoading={getActiveConnection()?.status === 'connecting'}
            themeColors={tc}
          />
        </div>
      </footer>
    </div>
  )
}

export const MergedLayout = React.memo(MergedLayoutComponent)
