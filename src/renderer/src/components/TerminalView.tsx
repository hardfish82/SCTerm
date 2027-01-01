import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { ConnectionInstance, TerminalConfig } from '../../../shared/types'
import { DEFAULT_TERMINAL_CONFIG } from '../../../shared/terminal-themes'
import { useLocale } from '../LocaleContext'
import '@xterm/xterm/css/xterm.css'

type TerminalShortcutCommand = 'terminal:searchHistory' | 'terminal:searchContent'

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
  const isVisibleRef = useRef<boolean>(isVisible)
  const onCurrentPathChangeRef = useRef(onCurrentPathChange)
  // 用于缓冲终端输出，直到检测到完整命令
  const stdoutBufferRef = useRef<string>('')

  useEffect(() => {
    isVisibleRef.current = isVisible
  }, [isVisible])

  useEffect(() => {
    onCurrentPathChangeRef.current = onCurrentPathChange
  }, [onCurrentPathChange])

  // 搜索状态
  const [searchVisible, setSearchVisible] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [historyCommands, setHistoryCommands] = useState<string[]>([])
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // 终端内容搜索状态
  const [contentSearchVisible, setContentSearchVisible] = useState(false)
  const [contentSearchQuery, setContentSearchQuery] = useState('')
  const contentSearchInputRef = useRef<HTMLInputElement>(null)

  // 通过远程 SSH 执行 history 命令获取命令历史
  const fetchHistoryCommands = useCallback(async () => {
    setIsLoadingHistory(true)
    try {
      const result = await window.electronAPI.execCommand({
        connectionId,
        // 分别取 bash/zsh 历史文件末尾 5000 条，保留原始写入顺序（避免无时间戳时 sort -k1,1n 按字母重排破坏时间顺序）
        command: `(awk '/^#[0-9]+$/{ts=substr($0,2);next}{if($0!=""&&$0!="history"){print(ts?ts:"0")"\\t"$0;ts=""}}' ~/.bash_history 2>/dev/null | tail -n 5000; awk '/^: [0-9]+:[0-9]+;/{ts=$0;sub(/^: /,"",ts);sub(/:[0-9]+;.*/,"",ts);cmd=$0;sub(/^: [0-9]+:[0-9]+;/,"",cmd);if(cmd!=""&&cmd!="history")print ts"\\t"cmd;next}{if($0!=""&&$0!="history")print"0\\t"$0}' ~/.zsh_history 2>/dev/null | tail -n 5000)`
      })
      if (result.success && result.output) {
        const lines = (result.output as string)
          .split('\n')
          .map((line: string) => line.trim())
          .filter((line: string) => line.length > 1)

        // 解析 "时间戳\t命令" 格式，记录行号用于排序
        const entries: Array<{ ts: number; idx: number; cmd: string }> = []
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i]
          const tabIdx = line.indexOf('\t')
          if (tabIdx > -1) {
            const ts = parseInt(line.substring(0, tabIdx)) || 0
            const cmd = line.substring(tabIdx + 1).trim()
            if (cmd) entries.push({ ts, idx: i, cmd })
          } else {
            if (line) entries.push({ ts: 0, idx: i, cmd: line })
          }
        }

        // 去重：同一命令只保留时间戳最大（最新）的那条，同时记录行号
        const cmdMap = new Map<string, { ts: number; idx: number }>()
        for (const entry of entries) {
          const existing = cmdMap.get(entry.cmd)
          if (!existing || entry.ts > existing.ts || (entry.ts === existing.ts && entry.idx > existing.idx)) {
            cmdMap.set(entry.cmd, { ts: entry.ts, idx: entry.idx })
          }
        }

        // 按时间戳倒序排列（最新在前），时间戳相同时按行号倒序（文件越靠后 = 越新）
        const uniqueCommands = Array.from(cmdMap.entries())
          .sort((a, b) => b[1].ts - a[1].ts || b[1].idx - a[1].idx)
          .map(([cmd]) => cmd)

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

  const resolvedTerminalConfig: TerminalConfig = terminalConfig || DEFAULT_TERMINAL_CONFIG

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
      const titleMatch = output.match(/\x1b\]0;[^:]+:(.+?)\x07/)
      if (titleMatch && titleMatch[1]) {
        return titleMatch[1].trim().replace(/[\r\n]/g, '')
      }

      const altMatch = output.match(/\x1b\]0;[^:]+:([^\x07]+)/)
      if (altMatch && altMatch[1]) {
        return altMatch[1].trim().replace(/[\r\n]/g, '')
      }

      return null
    }

    // 辅助函数：从终端输出中检测可能的路径变化
    const detectPathChangeFromOutput = (output: string): boolean => {
      if (!onCurrentPathChangeRef.current) return false

      const path = extractCurrentPathFromTerminalTitle(output)
      if (path) {
        onCurrentPathChangeRef.current(path)
        return true
      }

      return false
    }

    // 辅助函数：处理缓冲的终端输出
    const processBufferedStdout = () => {
      if (stdoutBufferRef.current.length === 0) return

      const bufferedData = stdoutBufferRef.current
      stdoutBufferRef.current = ''
      detectPathChangeFromOutput(bufferedData)
    }

    // Listen for terminal data
    const unsubscribe = window.electronAPI.onTerminalData(
      (data) => {
        if (data.connectionId !== connectionId || !terminalInstanceRef.current) {
          return
        }

        const { data: terminalData, type } = data.data

        if (type === 'stdout') {
          terminalInstanceRef.current.write(terminalData)

          stdoutBufferRef.current += terminalData
          if (terminalData.includes('\r') || terminalData.includes('\n') || stdoutBufferRef.current.length > 5000) {
            processBufferedStdout()
          }
        } else if (type === 'stderr') {
          terminalInstanceRef.current.write(`\x1b[31m${terminalData}\x1b[0m`)

          if (onCurrentPathChangeRef.current && terminalData.includes('CLEANTERM_PWD:')) {
            const match = terminalData.match(/CLEANTERM_PWD:(.+)/)
            if (match && match[1]) {
              onCurrentPathChangeRef.current(match[1].trim())
            }
          }

          detectPathChangeFromOutput(terminalData)
        }
      }
    )

    // Listen for connection status
    const unsubscribeStatus = window.electronAPI.onConnectionStatus(
      (data: { connectionId: string; status: ConnectionInstance['status']; error?: string }) => {
        if (data.connectionId === connectionId) {
          if (data.status === 'connected' && onCurrentPathChangeRef.current) {
            setTimeout(async () => {
              try {
                const result = await window.electronAPI.getWorkingDirectory(connectionId)
                if (result.success && result.path) {
                  onCurrentPathChangeRef.current?.(result.path)
                } else {
                  const sftpResult = await window.electronAPI.listDirectory({ connectionId })
                  if (sftpResult.success && sftpResult.path) {
                    onCurrentPathChangeRef.current?.(sftpResult.path)
                  }
                }
              } catch (error) {
                console.error('Failed to get initial working directory:', error)
              }
            }, 500)
          }

          if (isVisibleRef.current && terminalInstanceRef.current) {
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
      if (terminalInstanceRef.current) {
        terminalInstanceRef.current.dispose()
        terminalInstanceRef.current = null
      }
      fitAddonRef.current = null
      searchAddonRef.current = null
    }
  }, [connectionId])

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

    if (shortcutAction.command === 'terminal:searchHistory') {
      // 打开命令历史搜索
      setSearchVisible(true)
      setSearchQuery('')
      setSelectedIndex(-1)
      fetchHistoryCommands()
    } else if (shortcutAction.command === 'terminal:searchContent') {
      // 打开终端内容搜索
      setContentSearchVisible(true)
      setContentSearchQuery('')
    }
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
      // 先清空当前输入行（Ctrl+A 到行首 + Ctrl+K 删到行尾），再写入选中的命令
      window.electronAPI.writeToTerminal({ connectionId, data: '\x01\x0b' + filteredCommands[idx] + '\r' })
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

  // 终端内容搜索
  const handleContentSearchClose = () => {
    setContentSearchVisible(false)
    setContentSearchQuery('')
    searchAddonRef.current?.clearDecorations()
    terminalInstanceRef.current?.focus()
  }

  const handleContentSearchNext = (query: string) => {
    if (query && searchAddonRef.current) {
      searchAddonRef.current.findNext(query, { incremental: true })
    }
  }

  const handleContentSearchPrev = (query: string) => {
    if (query && searchAddonRef.current) {
      searchAddonRef.current.findPrevious(query)
    }
  }

  // auto-focus and reset when visible
  useEffect(() => {
    if (searchVisible) {
      setSelectedIndex(-1)
      setTimeout(() => searchInputRef.current?.focus(), 0)
    }
  }, [searchVisible])

  useEffect(() => {
    if (contentSearchVisible) {
      setTimeout(() => contentSearchInputRef.current?.focus(), 0)
    }
  }, [contentSearchVisible])

  return (
    <div className="h-full flex flex-col relative px-2">
      {/* Terminal Container - Full screen, no status bars */}
      <div
        ref={terminalRef}
        className="terminal-container flex-1"
        style={{ backgroundColor: resolvedTerminalConfig.theme.background }}
      />

      {/* 终端内容搜索栏 */}
      {contentSearchVisible && (
        <div
          className="absolute top-2 right-4 z-50 flex items-center rounded-lg shadow-lg border px-3 py-1.5 space-x-2"
          style={{
            backgroundColor: resolvedTerminalConfig.theme.background || '#1e1e1e',
            borderColor: (resolvedTerminalConfig.theme.brightBlack || '#666') + '60',
          }}
        >
          <svg className="w-4 h-4 shrink-0" style={{ color: resolvedTerminalConfig.theme.foreground || '#fff', opacity: 0.5 }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={contentSearchInputRef}
            type="text"
            className="bg-transparent border-none outline-none text-sm w-56"
            style={{ color: resolvedTerminalConfig.theme.foreground || '#fff' }}
            placeholder={t.search.contentPlaceholder || 'Search...'}
            value={contentSearchQuery}
            onChange={(e) => {
              setContentSearchQuery(e.target.value)
              handleContentSearchNext(e.target.value)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                handleContentSearchClose()
              } else if (e.key === 'Enter') {
                e.preventDefault()
                if (e.shiftKey) {
                  handleContentSearchPrev(contentSearchQuery)
                } else {
                  handleContentSearchNext(contentSearchQuery)
                }
              }
            }}
          />
          <button
            className="p-1 rounded hover:opacity-80"
            style={{ color: resolvedTerminalConfig.theme.foreground || '#fff', opacity: 0.6 }}
            onClick={() => handleContentSearchPrev(contentSearchQuery)}
            title={t.search.prevMatch || 'Previous'}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
            </svg>
          </button>
          <button
            className="p-1 rounded hover:opacity-80"
            style={{ color: resolvedTerminalConfig.theme.foreground || '#fff', opacity: 0.6 }}
            onClick={() => handleContentSearchNext(contentSearchQuery)}
            title={t.search.nextMatch || 'Next'}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <button
            className="p-1 rounded hover:opacity-80"
            style={{ color: resolvedTerminalConfig.theme.foreground || '#fff', opacity: 0.6 }}
            onClick={handleContentSearchClose}
            title="Esc"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Command history search popover */}
      {searchVisible && (
        <div className="absolute inset-0 z-50 flex items-start justify-center pt-20" onClick={handleSearchClose}>
          <div
            className="w-[780px] max-w-[90vw] max-h-[400px] rounded-lg shadow-2xl border flex flex-col overflow-hidden"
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
                        window.electronAPI.writeToTerminal({ connectionId, data: '\x01\x0b' + cmd + '\r' })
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
