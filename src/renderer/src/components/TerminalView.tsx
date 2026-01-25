import React, { useEffect, useRef, useState } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { ConnectionInstance } from '../../../shared/types'
import '@xterm/xterm/css/xterm.css'

interface TerminalViewProps {
  connectionId: string
  connection: ConnectionInstance | undefined
}

function TerminalViewComponent({ connectionId, connection }: TerminalViewProps): React.ReactElement {
  const terminalRef = useRef<HTMLDivElement>(null)
  const terminalInstanceRef = useRef<Terminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const searchAddonRef = useRef<SearchAddon | null>(null)
  const [isConnected, setIsConnected] = useState(false)

  useEffect(() => {
    if (!terminalRef.current) return

    // Check if terminal already exists for this connection
    let terminal: Terminal
    let shouldInitialize = true
    
    if (terminalInstanceRef.current) {
      // Terminal already exists, just make sure it's attached to the DOM
      if (!terminalRef.current.contains(terminalInstanceRef.current.element)) {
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
      terminal.onData((data) => {
        window.electronAPI.writeToTerminal({ connectionId, data })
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
    const unsubscribe = window.electronAPI.onTerminalData((data: { connectionId: string; data: { data: string; type: 'stdout' | 'stderr' } }) => {
      if (data.connectionId === connectionId && terminalInstanceRef.current) {
        const { data: terminalData, type } = data.data
        
        if (type === 'stdout') {
          terminalInstanceRef.current.write(terminalData)
        } else if (type === 'stderr') {
          terminalInstanceRef.current.write(`\x1b[31m${terminalData}\x1b[0m`)
        }
      }
    })

    // Listen for connection status
    const unsubscribeStatus = window.electronAPI.onConnectionStatus((data: { connectionId: string; status: ConnectionInstance['status'] }) => {
      if (data.connectionId === connectionId) {
        setIsConnected(data.status === 'connected')
        
        if (data.status === 'disconnected' && terminalInstanceRef.current) {
           terminalInstanceRef.current.write(`\r\n\x1b[31m[连接已断开]\x1b[0m\r\n`)
        } else if (data.status === 'error' && terminalInstanceRef.current) {
           terminalInstanceRef.current.write(`\r\n\x1b[31m[错误: ${data.error}]\x1b[0m\r\n`)
        }
      }
    })

    return () => {
      resizeObserver.disconnect()
      unsubscribe()
      unsubscribeStatus()
      // Don't dispose terminal when component unmounts, keep it alive for tab switching
      // Only cleanup observers and listeners
    }
  }, [connectionId])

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

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + C: Copy
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        e.preventDefault()
        handleCopy()
      }
      
      // Ctrl/Cmd + V: Paste
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        e.preventDefault()
        handlePaste()
      }
      
      // Ctrl/Cmd + K: Clear terminal
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        handleClear()
      }
      
      // Ctrl/Cmd + F: Find/Search
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        handleFind()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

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
        terminalInstanceRef.current.write(`\r\n\x1b[33m[搜索功能未完全启用: "${searchTerm}"]\x1b[0m\r\n`)
      }
    }
  }

  return (
    <div className="h-full flex flex-col">
      {/* Terminal Toolbar - Simplified */}
      <div className="bg-gray-800 border-b border-gray-700 px-4 py-2">
        <div className="flex items-center space-x-2">
          <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-sm text-gray-300">
              {connection ? `连接: ${connection.id.slice(0, 8)}...` : '加载中'}
            </span>
            <span className="text-sm text-gray-500">
              {isConnected ? '已连接' : '已断开'}
            </span>
        </div>
      </div>

      {/* Terminal Container */}
      <div ref={terminalRef} className="terminal-container flex-1" />
      
      {/* Status Bar */}
      <div className="bg-gray-800 border-t border-gray-700 px-4 py-1 text-xs text-gray-400">
        <div className="flex items-center justify-between">
           <div>
              SSH 终端 • {connectionId.slice(0, 8)}...
           </div>
          <div>
            {terminalInstanceRef.current && (
              <span>
                {terminalInstanceRef.current.cols}×{terminalInstanceRef.current.rows}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export const TerminalView = React.memo(TerminalViewComponent)