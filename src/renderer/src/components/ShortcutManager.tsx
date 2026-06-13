import React, { useState, useEffect } from 'react'
import { ShortcutConfig } from '../../../shared/types'

interface ShortcutManagerProps {
  shortcuts: ShortcutConfig[]
  onUpdateShortcuts: (shortcuts: ShortcutConfig[]) => void
}

export function ShortcutManager({ shortcuts, onUpdateShortcuts }: ShortcutManagerProps): React.ReactElement {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editKey, setEditKey] = useState('')
  const [isRecording, setIsRecording] = useState(false)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isRecording) return

      e.preventDefault()
      e.stopPropagation()

      const keys: string[] = []

      if (e.key === 'Escape') {
        handleCancelEdit()
        return
      }

      if (e.ctrlKey || e.metaKey) keys.push('CmdOrCtrl')
      if (e.altKey) keys.push('Alt')
      if (e.shiftKey) keys.push('Shift')
      
      // Add the actual key (avoid adding modifier keys twice)
      if (!['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) {
        const key =
          e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key
        keys.push(key)
      }

      if (keys.length > 0) {
        const shortcut = keys.join('+')
        setEditKey(shortcut)
        setIsRecording(false)
      }
    }

    if (isRecording) {
      window.addEventListener('keydown', handleKeyDown)
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isRecording])

  const handleStartRecording = (shortcutId: string, currentKey: string) => {
    setEditingId(shortcutId)
    setEditKey(currentKey)
    setIsRecording(true)
  }

  const handleSaveShortcut = () => {
    if (!editingId || !editKey) return

    const isDuplicate = shortcuts.some(
      (shortcut) => shortcut.id !== editingId && shortcut.key === editKey
    )

    if (isDuplicate) {
      alert('该快捷键已被其他操作使用，请更换组合键。')
      return
    }

    const updatedShortcuts = shortcuts.map(shortcut =>
      shortcut.id === editingId ? { ...shortcut, key: editKey } : shortcut
    )

    onUpdateShortcuts(updatedShortcuts)
    setEditingId(null)
    setEditKey('')
    setIsRecording(false)
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditKey('')
    setIsRecording(false)
  }

  const handleResetToDefaults = () => {
    const defaultShortcuts: ShortcutConfig[] = [
      {
        id: 'new-connection',
        name: 'New Connection',
        key: 'CmdOrCtrl+N',
        command: 'connection:new',
        description: 'Create a new SSH connection'
      },
      {
        id: 'close-tab',
        name: 'Close Tab',
        key: 'CmdOrCtrl+W',
        command: 'tab:close',
        description: 'Close current terminal tab'
      },
      {
        id: 'next-tab',
        name: 'Next Tab',
        key: 'CmdOrCtrl+Tab',
        command: 'tab:next',
        description: 'Switch to next terminal tab'
      },
      {
        id: 'prev-tab',
        name: 'Previous Tab',
        key: 'CmdOrCtrl+Shift+Tab',
        command: 'tab:previous',
        description: 'Switch to previous terminal tab'
      },
      {
        id: 'copy',
        name: 'Copy',
        key: 'CmdOrCtrl+C',
        command: 'terminal:copy',
        description: 'Copy selected text from terminal'
      },
      {
        id: 'paste',
        name: 'Paste',
        key: 'CmdOrCtrl+V',
        command: 'terminal:paste',
        description: 'Paste text into terminal'
      },
      {
        id: 'clear',
        name: 'Clear Terminal',
        key: 'CmdOrCtrl+K',
        command: 'terminal:clear',
        description: 'Clear terminal screen'
      },
      {
        id: 'find',
        name: 'Find',
        key: 'CmdOrCtrl+F',
        command: 'terminal:find',
        description: 'Search in terminal output'
      }
    ]

    onUpdateShortcuts(defaultShortcuts)
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-white">Keyboard Shortcuts</h2>
          <p className="text-gray-400">Customize keyboard shortcuts for quick actions</p>
        </div>
        
        <button
          className="btn btn-secondary"
          onClick={handleResetToDefaults}
        >
          Reset to Defaults
        </button>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-800">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                Action
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                Description
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                Shortcut
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-700">
            {shortcuts.map(shortcut => (
              <tr key={shortcut.id} className="hover:bg-gray-800/50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-white">{shortcut.name}</div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm text-gray-300">{shortcut.description}</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {editingId === shortcut.id ? (
                    <div className="flex items-center space-x-2">
                      <div className="relative">
                        <input
                          type="text"
                          className="input w-48"
                          value={editKey}
                          onChange={(e) => setEditKey(e.target.value)}
                          placeholder="Press keys to record..."
                          readOnly={isRecording}
                        />
                        {isRecording && (
                          <div className="absolute inset-0 flex items-center justify-center bg-gray-900/90 rounded-lg">
                            <div className="flex items-center space-x-2">
                              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                              <span className="text-sm text-white">Recording...</span>
                            </div>
                          </div>
                        )}
                      </div>
                      <button
                        className="px-3 py-1 text-sm bg-green-600 hover:bg-green-700 rounded text-white"
                        onClick={handleSaveShortcut}
                        disabled={!editKey}
                      >
                        Save
                      </button>
                      <button
                        className="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                        onClick={handleCancelEdit}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <kbd className="px-2 py-1 text-sm font-mono bg-gray-700 rounded text-gray-300">
                        {shortcut.key}
                      </kbd>
                    </div>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {editingId !== shortcut.id && (
                    <button
                      className="text-primary-400 hover:text-primary-300"
                      onClick={() => handleStartRecording(shortcut.id, shortcut.key)}
                    >
                      Edit
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 p-4 bg-gray-800 rounded-lg">
        <h3 className="text-lg font-medium text-white mb-2">Shortcut Tips</h3>
        <ul className="text-sm text-gray-400 space-y-1">
          <li>• Use <kbd className="px-1 py-0.5 bg-gray-700 rounded text-xs">Ctrl</kbd> on Windows/Linux or <kbd className="px-1 py-0.5 bg-gray-700 rounded text-xs">Cmd</kbd> on macOS</li>
          <li>• Combine with <kbd className="px-1 py-0.5 bg-gray-700 rounded text-xs">Shift</kbd>, <kbd className="px-1 py-0.5 bg-gray-700 rounded text-xs">Alt</kbd>, or letter/number keys</li>
          <li>• Click &quot;Edit&quot; and press the desired key combination to record</li>
          <li>• Press &quot;Escape&quot; to cancel recording</li>
        </ul>
      </div>
    </div>
  )
}
