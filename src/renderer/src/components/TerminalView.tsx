import React, { useEffect, useRef, useState } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { ConnectionInstance } from '../../../shared/types'
import '@xterm/xterm/css/xterm.css'

interface TerminalViewProps {
  connectionId: string
  connection?: ConnectionInstance
  isVisible?: boolean
  onCurrentPathChange?: (path: string) => void
}

function TerminalViewComponent({
  connectionId,
  connection,
  isVisible = true,
  onCurrentPathChange
}: TerminalViewProps): React.ReactElement {
  const terminalRef = useRef<HTMLDivElement>(null)
  const terminalInstanceRef = useRef<Terminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const searchAddonRef = useRef<SearchAddon | null>(null)
  const [isConnected, setIsConnected] = useState<boolean>(false)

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
      const newTerminal = new Terminal({
        fontSize: 14,
        fontFamily: 'Menlo, Monaco, "Courier New", monospace',
        theme: {
          foreground: '#ffffff',
          background: '#1e1e1e',
          cursor: '#ffffff',
          black: '#000000',
          red: '#cd3131',
          green: '#0dbc79',
          yellow: '#e5e510',
          blue: '#2472c8',
          magenta: '#bc3fbc',
          cyan: '#11a8cd',
          white: '#e5e5e5',
          brightBlack: '#666666',
          brightRed: '#f14c4c',
          brightGreen: '#23d18b',
          brightYellow: '#f5f543',
          brightBlue: '#3b8eea',
          brightMagenta: '#d670d6',
          brightCyan: '#29b8db',
          brightWhite: '#ffffff'
        },
        cursorBlink: true,
        cursorStyle: 'block',
        scrollback: 10000,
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
      fitAddon.fit()

      terminalInstanceRef.current = newTerminal
      fitAddonRef.current = fitAddon
      searchAddonRef.current = searchAddon
      terminal = newTerminal
    }

  // Handle terminal input (only set up once)
  if (shouldInitialize) {
    // 缓冲用户输入，用于检测完整的命令
    let inputBuffer = ''
    
    terminal.onData((data) => {
      window.electronAPI.writeToTerminal({ connectionId, data })
      
      // 累积输入到缓冲，用于检测完整命令
      inputBuffer += data
      
      // 检测回车/换行符，表示命令输入完成
      if (data.includes('\r') || data.includes('\n')) {
        // 检查缓冲中是否包含cd命令
        if (onCurrentPathChange && inputBuffer.trim()) {
          const lines = inputBuffer.split(/[\r\n]+/)
          let cdDetected = false
          
          for (const line of lines) {
            const trimmedLine = line.trim()
            // 检测cd命令的各种形式：cd, cd .., cd /path, cd ~, cd -
            if (trimmedLine === 'cd' || trimmedLine.startsWith('cd ')) {
              console.log('检测到完整的cd命令:', trimmedLine)
              cdDetected = true
              // 延迟更长时间，确保命令执行完成
              setTimeout(async () => {
                try {
                  console.log('开始获取当前工作目录...')
                  const result = await window.electronAPI.getWorkingDirectory(connectionId)
                  console.log('getWorkingDirectory结果:', result)
                  if (result.success && result.path) {
                    console.log('后台静默检测到路径变化:', result.path)
                    onCurrentPathChange(result.path)
                  } else if (result.error) {
                    console.warn('获取当前路径失败:', result.error)
                    // 优雅降级：使用SFTP获取路径
                    try {
                      console.log('尝试通过SFTP回退获取路径...')
                      const sftpResult = await window.electronAPI.listDirectory({ connectionId })
                      console.log('SFTP回退结果:', sftpResult)
                      if (sftpResult.success && sftpResult.path) {
                        console.log('通过SFTP回退检测到路径变化:', sftpResult.path)
                        onCurrentPathChange(sftpResult.path)
                      }
                    } catch (fallbackError) {
                      console.error('SFTP回退也失败:', fallbackError)
                    }
                  }
                } catch (error) {
                  console.error('获取当前路径失败:', error)
                }
              }, 1000) // 给cd命令更长的执行时间
              break
            }
          }
          
          // 无论是否检测到cd命令，都打印日志
          if (!cdDetected) {
            console.log('未检测到cd命令，输入缓冲内容:', inputBuffer)
          }
        }
        // 清空缓冲
        inputBuffer = ''
      }
      
      // 如果缓冲过长，清空它（防止内存泄漏）
      if (inputBuffer.length > 1000) {
        inputBuffer = ''
      }
    })
  }

    // Handle terminal resize
    const resizeObserver = new ResizeObserver(() => {
      if (fitAddonRef.current) {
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

    // Listen for terminal data
    const unsubscribe = window.electronAPI.onTerminalData(
      (data) => {
        // 只有当当前tab可见时才处理数据
        if (!isVisible) {
          console.log(`Skipping data for ${connectionId} - tab not visible`)
          return
        }
        
        console.log(`Terminal data received for ${connectionId}:`, data.connectionId, data.data.type)
        
        // 严格过滤：只有匹配当前connectionId且终端实例存在时才处理
        if (data.connectionId !== connectionId) {
          console.log(`Skipping data - connectionId mismatch: ${data.connectionId} vs ${connectionId}`)
          return
        }
        
        if (!terminalInstanceRef.current) {
          console.log(`Skipping data - terminal instance not available for ${connectionId}`)
          return
        }

        const { data: terminalData, type } = data.data

        if (type === 'stdout') {
          terminalInstanceRef.current.write(terminalData)
          
          // 尝试从输出中解析路径
          if (onCurrentPathChange && terminalData.includes('CLEANTERM_PWD:')) {
            const match = terminalData.match(/CLEANTERM_PWD:(.+)/)
            if (match && match[1]) {
              const path = match[1].trim()
              console.log('检测到路径变化:', path)
              onCurrentPathChange(path)
            }
          }
        } else if (type === 'stderr') {
          terminalInstanceRef.current.write(`\x1b[31m${terminalData}\x1b[0m`)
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

  // 当tab可见性变化时，自动聚焦终端
  useEffect(() => {
    if (isVisible && terminalInstanceRef.current) {
      console.log(`Focusing terminal for ${connectionId} - tab is visible`)
      // 延迟一点确保DOM已经完全渲染
      setTimeout(() => {
        if (terminalInstanceRef.current?.element) {
          terminalInstanceRef.current.focus()
        }
      }, 50)
    }
  }, [isVisible, connectionId])

  useEffect(() => {
    const handleResize = () => {
      if (fitAddonRef.current) {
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

  // 键盘快捷键处理已经移到 MergedLayout 组件中，避免重复监听
  // 终端特定的快捷键（如复制粘贴）由 xterm 自身处理

  const handleCopy = () => {
    if (terminalInstanceRef.current) {
      const selection = terminalInstanceRef.current.getSelection()
      if (selection) {
        navigator.clipboard.writeText(selection)
      }
    }
  }

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (terminalInstanceRef.current) {
        terminalInstanceRef.current.paste(text)
      }
    } catch (error) {
      console.error('Failed to paste:', error)
    }
  }

  const handleClear = () => {
    if (terminalInstanceRef.current) {
      terminalInstanceRef.current.clear()
    }
  }

  const handleFind = () => {
    if (terminalInstanceRef.current && searchAddonRef.current) {
      const searchTerm = prompt('搜索终端内容')
      if (searchTerm) {
        // Activate search in terminal
        searchAddonRef.current.findNext(searchTerm)

        // Show a subtle notification instead of alert
        if (terminalInstanceRef.current) {
          terminalInstanceRef.current.write(`\r\n\x1b[33m[搜索: "${searchTerm}"]\x1b[0m\r\n`)
        }
      }
    } else if (terminalInstanceRef.current) {
      // Fallback if search addon not available
      const searchTerm = prompt('搜索终端内容')
      if (searchTerm) {
        terminalInstanceRef.current.write(
          `\r\n\x1b[33m[搜索功能未完全启用: "${searchTerm}"]\x1b[0m\r\n`
        )
      }
    }
  }

  return (
    <div className="h-full flex flex-col">
      {/* Terminal Container - Full screen, no status bars */}
      <div ref={terminalRef} className="terminal-container flex-1" />
    </div>
  )
}

export const TerminalView = React.memo(TerminalViewComponent)
