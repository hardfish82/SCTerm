import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { FileManager } from '../FileManager'
import { LocaleProvider } from '../../LocaleContext'
import { DEFAULT_TERMINAL_THEME, getThemeColors } from '../../../../shared/terminal-themes'

const themeColors = getThemeColors(DEFAULT_TERMINAL_THEME)

describe('FileManager', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(window as any).electronAPI = {
      ...(window as any).electronAPI,
      hasSFTP: jest.fn().mockResolvedValue(true),
      listDirectory: jest.fn().mockResolvedValue({
        success: true,
        path: '/Users/macos',
        files: [
          {
            name: 'Documents',
            path: '/Users/macos/Documents',
            type: 'directory',
            size: 0,
            permissions: 'drwxr-xr-x',
            owner: 'macos',
            group: 'staff',
            modifiedTime: 1700000000000,
            accessedTime: 1700000000000
          },
          {
            name: 'readme.txt',
            path: '/Users/macos/readme.txt',
            type: 'file',
            size: 1024,
            permissions: '-rw-r--r--',
            owner: 'macos',
            group: 'staff',
            modifiedTime: 1700000000000,
            accessedTime: 1700000000000
          }
        ]
      }),
      onTransferProgress: jest.fn(() => jest.fn())
    }
  })

  it('loads directory once and exits loading state when tilde path resolves to absolute path', async () => {
    const onPathChange = jest.fn()

    render(
      <LocaleProvider locale="zh-CN">
        <FileManager
          connectionId="conn-1"
          themeColors={themeColors}
          currentPath="~"
          onPathChange={onPathChange}
        />
      </LocaleProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Documents')).toBeInTheDocument()
      expect(screen.getByText('readme.txt')).toBeInTheDocument()
    })

    expect(screen.queryByText('加载中...')).not.toBeInTheDocument()
    expect((window as any).electronAPI.listDirectory).toHaveBeenCalledTimes(1)
    expect(onPathChange).not.toHaveBeenCalled()
  })
})
