import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { ConnectionInstance, TerminalConfig } from '../../../shared/types'
import { useLocale } from '../LocaleContext'
import '@xterm/xterm/css/xterm.css'

type TerminalShortcutCommand = 'terminal:searchHistory'

interface TerminalViewProps {
  connectionId: string
  connection?: ConnectionInstance
  isVisible?: boolean
  terminalConfig?: TerminalConfig | null
  shortcutAction?: { id: number; command: TerminalShortcutCommand } | null
  onShortcutActionConsumed?: () => void
  onCurrentPathChange?: (path: string) => void
}

function TerminalViewComponent({
  connectionId,
  connection,
  isVisible = true,
  terminalConfig,
  shortcutAction,
  onShortcutActionConsumed,
  onCurrentPathChange
}: TerminalViewProps): React.ReactElement {
  const { t } = useLocale()
  const terminalRef = useRef<HTMLDivElement>(null)
  const terminalInstanceRef = useRef<Terminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const searchAddonRef = useRef<SearchAddon | null>(null)
  const [isConnected, setIsConnected] = useState<boolean>(false)
  // 用于检测cd命令的输出缓冲
  const outputBufferRef = useRef<string>('')
  const lastPathCheckTimeRef = useRef<number>(0)
  // 用于缓冲终端输出，直到检测到完整命令
  const stdoutBufferRef = useRef<string>('')

  // 搜索状态
  const [searchVisible, setSearchVisible] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [historyCommands, setHistoryCommands] = useState<string[]>([])
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // 通过远程 SSH 执行 history 命令获取命令历史
  const fetchHistoryCommands = useCallback(async () => {
    setIsLoadingHistory(true)
    try {
      const result = await window.electronAPI.execCommand({
        connectionId,
        command: 'cat ~/.bash_history ~/.zsh_history ~/.sh_history ~/.history 2>/dev/null | grep -v "^#" | grep -v "^history" | tail -n 2000'
      })
      if (result.success && result.output) {
        const lines = (result.output as string)
          .split('\n')
          .map((line: string) => line.trim())
          .filter((line: string) => line.length > 1)
        // 去重（保留最近出现的，逆序排列：最新在前）
        const seen = new Set<string>()
        const uniqueCommands: string[] = []
        for (let i = lines.length - 1; i >= 0; i--) {
          if (!seen.has(lines[i])) {
            seen.add(lines[i])
            uniqueCommands.push(lines[i])
          }
        }
        setHistoryCommands(uniqueCommands)
      } else {
        setHistoryCommands([])
      }
    } catch (error) {
      console.error('Failed to fetch history:', error)
      setHistoryCommands([])
    } finally {
      setIsLoadingHistory(false)
    }
  }, [connectionId])

  const resolvedTerminalConfig: TerminalConfig = terminalConfig || {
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
  }

  const canMeasureTerminal = (): boolean => {
    const container = terminalRef.current
    return Boolean(
      container &&
        container.offsetParent !== null &&
        container.clientWidth > 0 &&
        container.clientHeight > 0
    )
  }

  useEffect(() => {
    if (!terminalRef.current) return

    // Check if terminal already exists for this connection
    let terminal: Terminal
    let shouldInitialize = true

    if (terminalInstanceRef.current) {
      // Terminal already exists, just make sure it's attached to the DOM
      const element = terminalInstanceRef.current.element
      if (element && !terminalRef.current.contains(element)) {
        terminalInstanceRef.current.open(terminalRef.current)
      }
      terminal = terminalInstanceRef.current
      shouldInitialize = false
    } else {
      // Initialize terminal
      const xtermTheme = {
        ...resolvedTerminalConfig.theme,
        selectionBackground: resolvedTerminalConfig.theme.selection,
        selectionForeground: resolvedTerminalConfig.theme.selectionForeground
      }
      const newTerminal = new Terminal({
        fontSize: resolvedTerminalConfig.fontSize,
        fontFamily: resolvedTerminalConfig.fontFamily,
        theme: xtermTheme,
        cursorBlink: resolvedTerminalConfig.cursorBlink,
        cursorStyle: resolvedTerminalConfig.cursorStyle,
        scrollback: resolvedTerminalConfig.scrollback,
        convertEol: true,
        disableStdin: false,
        allowTransparency: false,
        tabStopWidth: 8
      })

      const fitAddon = new FitAddon()
      const searchAddon = new SearchAddon()
      const webLinksAddon = new WebLinksAddon()

      newTerminal.loadAddon(fitAddon)
      newTerminal.loadAddon(searchAddon)
      newTerminal.loadAddon(webLinksAddon)

      newTerminal.open(terminalRef.current)
      if (canMeasureTerminal()) {
        fitAddon.fit()
      }

      terminalInstanceRef.current = newTerminal
      fitAddonRef.current = fitAddon
      searchAddonRef.current = searchAddon
      terminal = newTerminal
    }

  // Handle terminal input (only set up once)
  if (shouldInitialize) {
    terminal.onData((data) => {
      window.electronAPI.writeToTerminal({ connectionId, data })
    })
  }

    // Handle terminal resize
    const resizeObserver = new ResizeObserver(() => {
      if (fitAddonRef.current && canMeasureTerminal()) {
        try {
          fitAddonRef.current.fit()
          const { cols, rows } = terminal
          window.electronAPI.resizeTerminal({ connectionId, cols, rows })
        } catch (error) {
          console.error('Failed to resize terminal:', error)
        }
      }
    })

    if (terminalRef.current) {
      resizeObserver.observe(terminalRef.current)
    }

    // 辅助函数：从终端标题中提取当前路径
    // 格式: \x1b]0;user@host:~/path
    const extractCurrentPathFromTerminalTitle = (output: string): string | null => {
      // 匹配终端标题序列 \x1b]0;user@host:path
      // 改进的正则：匹配从\x1b]0;开始，到\x07结束的终端标题
      // 使用非贪婪匹配，确保只匹配到第一个\x07
      const titleMatch = output.match(/\x1b\]0;[^:]+:(.+?)\x07/)
      if (titleMatch && titleMatch[1]) {
        let path = titleMatch[1].trim()
        console.log(`[PATH] 从终端标题提取原始路径: ${path}`)
        
        // 清理路径：移除可能的换行符和其他控制字符
        path = path.replace(/[\r\n]/g, '')
        
        // 处理相对路径（如~开头的路径）
        if (path.startsWith('~')) {
          // 如果需要，可以将~转换为绝对路径
          // 但通常保持原样即可
          console.log(`[PATH] 路径包含波浪线: ${path}`)
        }
        
        console.log(`[PATH] 最终路径: ${path}`)
        return path
      }
      
      // 备选方案：尝试更宽松的匹配，处理可能的变化
      const altMatch = output.match(/\x1b\]0;[^:]+:([^\x07]+)/)
      if (altMatch && altMatch[1]) {
        const path = altMatch[1].trim().replace(/[\r\n]/g, '')
        console.log(`[PATH] 备选方案提取路径: ${path}`)
        return path
      }
      
      console.log(`[PATH] 未找到终端标题路径`)
      return null
    }
    
    // 辅助函数：从终端输出中检测可能的路径变化
    const detectPathChangeFromOutput = (output: string): boolean => {
      if (!onCurrentPathChange) return false
      
      console.log(`[PATH] 检查输出中是否包含路径信息`)
      
      // 尝试从终端标题中提取路径
      const path = extractCurrentPathFromTerminalTitle(output)
      if (path) {
        console.log(`[PATH] 检测到路径: ${path}`)
        onCurrentPathChange(path)
        return true
      }
      
      return false
    }

    // 辅助函数：处理缓冲的终端输出
    const processBufferedStdout = () => {
      if (stdoutBufferRef.current.length === 0) return
      
      const bufferedData = stdoutBufferRef.current
      stdoutBufferRef.current = '' // 清空缓冲
      
      console.log(`[BUFFER] 处理缓冲的终端输出，长度: ${bufferedData.length}`)

      // 从输出中检测路径变化
      console.log(`[BUFFER] 调用 detectPathChangeFromOutput`)
      const detected = detectPathChangeFromOutput(bufferedData)
      console.log(`[BUFFER] detectPathChangeFromOutput 返回: ${detected}`)
    }

    // Listen for terminal data
    const unsubscribe = window.electronAPI.onTerminalData(
      (data) => {
        console.log(`[DEBUG] Terminal data received for ${connectionId}:`, data.connectionId, data.data.type, 'data length:', data.data.data?.length || 0)
        
        // 严格过滤：只有匹配当前connectionId且终端实例存在时才处理
        if (data.connectionId !== connectionId) {
          console.log(`[DEBUG] Skipping data - connectionId mismatch: ${data.connectionId} vs ${connectionId}`)
          return
        }
        
        if (!terminalInstanceRef.current) {
          console.log(`[DEBUG] Skipping data - terminal instance not available for ${connectionId}`)
          return
        }

        const { data: terminalData, type } = data.data
        console.log(`[DEBUG] Processing terminal data type: ${type}, data preview:`, terminalData?.substring(0, 50))

        if (type === 'stdout') {
          terminalInstanceRef.current.write(terminalData)
          
          // 将数据添加到缓冲
          stdoutBufferRef.current += terminalData
          
          // 检测是否包含换行符（回车），表示命令执行完成
          if (terminalData.includes('\r') || terminalData.includes('\n')) {
            console.log(`[BUFFER] 检测到换行符，处理缓冲数据`)
            processBufferedStdout()
          }
          
          // 如果缓冲过长，强制处理（防止内存泄漏）
          if (stdoutBufferRef.current.length > 5000) {
            console.log(`[BUFFER] 缓冲过长，强制处理`)
            processBufferedStdout()
          }
        } else if (type === 'stderr') {
          terminalInstanceRef.current.write(`\x1b[31m${terminalData}\x1b[0m`)
          
          // 错误输出：直接处理，不缓冲
          console.log(`[DEBUG] 直接处理stderr输出`)
          
          // 尝试从输出中解析路径（CLEANTERM_PWD标记）
          if (onCurrentPathChange && terminalData.includes('CLEANTERM_PWD:')) {
            const match = terminalData.match(/CLEANTERM_PWD:(.+)/)
            if (match && match[1]) {
              const path = match[1].trim()
              console.log('[DEBUG] 通过CLEANTERM_PWD检测到路径变化:', path)
              onCurrentPathChange(path)
            }
          }
          
          // 从错误输出中也可能检测到路径变化
          console.log(`[DEBUG] 调用 detectPathChangeFromOutput`)
          detectPathChangeFromOutput(terminalData)
        }
      }
    )

    // Listen for connection status
    const unsubscribeStatus = window.electronAPI.onConnectionStatus(
      (data: { connectionId: string; status: ConnectionInstance['status']; error?: string }) => {
        // 无论是否可见，都更新连接状态
        if (data.connectionId === connectionId) {
          setIsConnected(data.status === 'connected')

          // 连接成功后获取当前路径 - 通过SFTP而不是终端命令
          if (data.status === 'connected' && onCurrentPathChange) {
            // 延迟一点时间，确保终端已初始化
            setTimeout(async () => {
              try {
                // 使用新的优雅方案获取当前路径
                const result = await window.electronAPI.getWorkingDirectory(connectionId)
                if (result.success && result.path) {
                  console.log('连接成功后获取当前路径:', result.path)
                  onCurrentPathChange(result.path)
                } else if (result.error) {
                  console.warn('连接成功后获取当前路径失败:', result.error)
                  // 优雅降级：使用SFTP获取路径
                  try {
                    const sftpResult = await window.electronAPI.listDirectory({ connectionId })
                    if (sftpResult.success && sftpResult.path) {
                      console.log('通过SFTP回退获取当前路径:', sftpResult.path)
                      onCurrentPathChange(sftpResult.path)
                    }
                  } catch (fallbackError) {
                    console.error('SFTP回退也失败:', fallbackError)
                  }
                }
              } catch (error) {
                console.error('连接成功后获取当前路径失败:', error)
              }
            }, 500)
          }

          // 只有当tab可见时才显示断开/错误消息
          if (isVisible && terminalInstanceRef.current) {
            if (data.status === 'disconnected') {
              terminalInstanceRef.current.write(`\r\n\x1b[31m[连接已断开]\x1b[0m\r\n`)
            } else if (data.status === 'error') {
              const errorMessage = data.error || '未知错误'
              terminalInstanceRef.current.write(`\r\n\x1b[31m[错误: ${errorMessage}]\x1b[0m\r\n`)
            }
          }
        }
      }
    )

    return () => {
      resizeObserver.disconnect()
      unsubscribe()
      unsubscribeStatus()
      // Don't dispose terminal when component unmounts, keep it alive for tab switching
      // Only cleanup observers and listeners
    }
  }, [connectionId, isVisible, onCurrentPathChange])

  // 当tab可见性变化时，重新测量并刷新终端，再聚焦到末尾
  useEffect(() => {
    if (isVisible && terminalInstanceRef.current) {
      console.log(`Restoring terminal for ${connectionId} - tab is visible`)
      // 延迟一点确保DOM已经完全渲染
      setTimeout(() => {
        if (terminalInstanceRef.current?.element && canMeasureTerminal()) {
          if (fitAddonRef.current) {
            try {
              fitAddonRef.current.fit()
              const { cols, rows } = terminalInstanceRef.current
              window.electronAPI.resizeTerminal({ connectionId, cols, rows })
            } catch (error) {
              console.error('Failed to fit terminal when tab becomes visible:', error)
            }
          }

          if (terminalInstanceRef.current.rows > 0) {
            terminalInstanceRef.current.refresh(0, terminalInstanceRef.current.rows - 1)
          }

          terminalInstanceRef.current.scrollToBottom()
          terminalInstanceRef.current.focus()
        }
      }, 50)
    }
  }, [isVisible, connectionId])

  useEffect(() => {
    if (!terminalInstanceRef.current) {
      return
    }

    try {
      terminalInstanceRef.current.options.fontSize = resolvedTerminalConfig.fontSize
      terminalInstanceRef.current.options.fontFamily = resolvedTerminalConfig.fontFamily
      terminalInstanceRef.current.options.theme = {
        ...resolvedTerminalConfig.theme,
        selectionBackground: resolvedTerminalConfig.theme.selection,
        selectionForeground: resolvedTerminalConfig.theme.selectionForeground
      }
      terminalInstanceRef.current.options.cursorStyle = resolvedTerminalConfig.cursorStyle
      terminalInstanceRef.current.options.cursorBlink = resolvedTerminalConfig.cursorBlink
      terminalInstanceRef.current.options.scrollback = resolvedTerminalConfig.scrollback

      if (fitAddonRef.current && canMeasureTerminal()) {
        fitAddonRef.current.fit()
        const { cols, rows } = terminalInstanceRef.current
        window.electronAPI.resizeTerminal({ connectionId, cols, rows })
      }

      if (terminalInstanceRef.current.rows > 0) {
        terminalInstanceRef.current.refresh(0, terminalInstanceRef.current.rows - 1)
      }
    } catch (error) {
      console.error('Failed to apply terminal config:', error)
    }
  }, [connectionId, resolvedTerminalConfig])
  useEffect(() => {
    if (!shortcutAction || !isVisible) {
      return
    }

    // 打开命令历史搜索
    setSearchVisible(true)
    setSearchQuery('')
    setSelectedIndex(-1)
    fetchHistoryCommands()
    onShortcutActionConsumed?.()
  }, [shortcutAction, isVisible, fetchHistoryCommands, onShortcutActionConsumed])

  useEffect(() => {
    const handleResize = () => {
      if (fitAddonRef.current && canMeasureTerminal()) {
        try {
          fitAddonRef.current.fit()
        } catch (error) {
          console.error('Failed to fit terminal on window resize:', error)
        }
      }
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Cleanup terminal when component is unmounted (tab is closed)
  useEffect(() => {
    return () => {
      // Only dispose terminal if the tab is being closed
      // We'll rely on the parent component to tell us when to cleanup
      // For now, keep terminal alive
    }
  }, [])

  // 计算过滤后的命令列表
  const filteredCommands = searchQuery.trim()
    ? historyCommands.filter((cmd) =>
        cmd.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : historyCommands

  const executeSelectedCommand = () => {
    const idx =
      selectedIndex >= 0 && selectedIndex < filteredCommands.length
        ? selectedIndex
        : (filteredCommands.length > 0 ? 0 : -1)
    if (idx >= 0) {
      // 通过 SSH 通道写入终端，shell 才能正确记录和执行
      window.electronAPI.writeToTerminal({ connectionId, data: filteredCommands[idx] + '\r' })
    }
    handleSearchClose()
  }

  const handleSearchClose = () => {
    setSearchVisible(false)
    setSearchQuery('')
    setHistoryCommands([])
    setSelectedIndex(-1)
    terminalInstanceRef.current?.focus()
  }

  // auto-focus and reset when visible
  useEffect(() => {
    if (searchVisible) {
      setSelectedIndex(-1)
      setTimeout(() => searchInputRef.current?.focus(), 0)
    }
  }, [searchVisible])

  return (
    <div className="h-full flex flex-col relative px-2">
      {/* Terminal Container - Full screen, no status bars */}
      <div ref={terminalRef} className="terminal-container flex-1" />

      {/* Command history search popover */}
      {searchVisible && (
        <div className="absolute inset-0 z-50 flex items-start justify-center pt-20" onClick={handleSearchClose}>
          <div
            className="w-[560px] max-h-[400px] rounded-lg shadow-2xl border flex flex-col overflow-hidden"
            style={{
              backgroundColor: resolvedTerminalConfig.theme.background || '#1e1e1e',
              borderColor: (resolvedTerminalConfig.theme.brightBlack || '#666') + '60',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search header */}
            <div className="flex items-center px-3 py-2 border-b shrink-0" style={{ borderColor: (resolvedTerminalConfig.theme.brightBlack || '#666') + '40' }}>
              <svg className="w-4 h-4 mr-2 shrink-0" style={{ color: resolvedTerminalConfig.theme.foreground || '#fff', opacity: 0.6 }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                className="flex-1 bg-transparent border-none outline-none text-sm"
                style={{ color: resolvedTerminalConfig.theme.foreground || '#fff' }}
                placeholder={t.search.placeholder}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setSelectedIndex(-1)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault()
                    handleSearchClose()
                    return
                  }
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    executeSelectedCommand()
                    return
                  }
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setSelectedIndex((prev) =>
                      prev < filteredCommands.length - 1 ? prev + 1 : filteredCommands.length - 1
                    )
                    return
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0))
                    return
                  }
                }}
              />
              <span className="text-xs ml-2 shrink-0" style={{ color: resolvedTerminalConfig.theme.brightBlack || '#666' }}>
                Esc {t.search.close}
              </span>
            </div>

            {/* Command list */}
            <div className="flex-1 overflow-y-auto">
              {isLoadingHistory ? (
                <div className="px-4 py-6 text-center text-xs" style={{ color: resolvedTerminalConfig.theme.brightBlack || '#666' }}>
                  {t.search.fetching}
                </div>
              ) : filteredCommands.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs" style={{ color: resolvedTerminalConfig.theme.brightBlack || '#666' }}>
                  {historyCommands.length === 0
                    ? t.search.noCommands
                    : t.search.noMatch}
                </div>
              ) : (
                filteredCommands.slice(0, 100).map((cmd, idx) => {
                  const isSelected = idx === selectedIndex
                  const matchText = searchQuery.trim() ? highlightMatch(cmd, searchQuery.trim()) : cmd
                  return (
                    <button
                      key={idx}
                      className="w-full text-left px-3 py-1.5 text-xs transition-colors truncate block"
                      style={{
                        backgroundColor: isSelected
                          ? (resolvedTerminalConfig.theme.selection || '#264f78')
                          : 'transparent',
                        color: isSelected
                          ? '#fff'
                          : (resolvedTerminalConfig.theme.foreground || '#ddd'),
                      }}
                      onClick={() => {
                        window.electronAPI.writeToTerminal({ connectionId, data: cmd + '\r' })
                        handleSearchClose()
                      }}
                    >
                      {matchText}
                    </button>
                  )
                })
              )}
            </div>

            {/* Footer hint */}
            <div className="px-3 py-1.5 border-t text-xs shrink-0 flex justify-between" style={{ borderColor: (resolvedTerminalConfig.theme.brightBlack || '#666') + '40', color: resolvedTerminalConfig.theme.brightBlack || '#666' }}>
              <span>{t.search.hint}</span>
              <span>{filteredCommands.length} {t.search.commands}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** 高亮匹配部分（简易实现，避免引入DOM渲染依赖） */
function highlightMatch(text: string, query: string): React.ReactNode {
  const lower = text.toLowerCase()
  const q = query.toLowerCase()
  const idx = lower.indexOf(q)
  if (idx === -1) return text
  return (
    <>
      {text.slice(0, idx)}
      <span style={{ color: '#f5c842', fontWeight: 600 }}>{text.slice(idx, idx + query.length)}</span>
      {text.slice(idx + query.length)}
    </>
  )
}

export const TerminalView = React.memo(TerminalViewComponent)
