import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { HostManager } from '../HostManager'
import { LocaleProvider } from '../../LocaleContext'
import { HostConfig } from '../../../../shared/types'
import { DEFAULT_TERMINAL_THEME, getThemeColors } from '../../../../shared/terminal-themes'

const themeColors = getThemeColors(DEFAULT_TERMINAL_THEME)

const mockHosts: HostConfig[] = [
  {
    id: '1',
    name: 'Production Server',
    host: 'prod.example.com',
    port: 2222,
    username: 'root',
    password: 'secret',
    group: 'Production',
    tags: ['production', 'web'],
    createdAt: 1000,
    updatedAt: 1000
  },
  {
    id: '2',
    name: 'Database Server',
    host: 'db.example.com',
    port: 22,
    username: 'postgres',
    group: 'Database',
    tags: ['database', 'production'],
    createdAt: 2000,
    updatedAt: 2000
  }
]

describe('HostManager', () => {
  const mockOnCreateHost = jest.fn()
  const mockOnUpdateHost = jest.fn()
  const mockOnDeleteHost = jest.fn()
  const mockOnReorderHosts = jest.fn()
  const mockOnConnect = jest.fn()
  const mockOnRefresh = jest.fn()

  const renderHostManager = (hosts: HostConfig[] = mockHosts) =>
    render(
      <LocaleProvider locale="zh-CN">
        <HostManager
          hosts={hosts}
          themeColors={themeColors}
          onCreateHost={mockOnCreateHost}
          onUpdateHost={mockOnUpdateHost}
          onDeleteHost={mockOnDeleteHost}
          onReorderHosts={mockOnReorderHosts}
          onConnect={mockOnConnect}
          onRefresh={mockOnRefresh}
        />
      </LocaleProvider>
    )

  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
  })

  it('renders host list correctly with groups and tags', () => {
    renderHostManager()

    expect(screen.getByText('主机列表')).toBeInTheDocument()
    expect(screen.getByText('Production Server')).toBeInTheDocument()
    expect(screen.getByText('Database Server')).toBeInTheDocument()
    expect(screen.getByText('prod.example.com:2222')).toBeInTheDocument()
    expect(screen.getByText('db.example.com:22')).toBeInTheDocument()
    expect(screen.getByText('#web')).toBeInTheDocument()
  })

  it('shows create host form when add button is clicked and supports inline tag input', () => {
    renderHostManager()

    fireEvent.click(screen.getByTitle('添加主机'))

    expect(screen.getByText('添加主机')).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('例如: 生产服务器'), { target: { value: 'New Node' } })
    fireEvent.change(screen.getByPlaceholderText('例如: 192.168.1.100 或 example.com'), { target: { value: '10.0.0.5' } })
    fireEvent.change(screen.getByPlaceholderText('例如: root'), { target: { value: 'ubuntu' } })

    const tagInput = screen.getByPlaceholderText('输入标签后按回车')
    fireEvent.change(tagInput, { target: { value: 'staging' } })
    fireEvent.keyDown(tagInput, { key: 'Enter' })

    fireEvent.click(screen.getByText('添加'))

    expect(mockOnCreateHost).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'New Node',
        host: '10.0.0.5',
        port: 22,
        username: 'ubuntu',
        tags: ['staging']
      })
    )
  })

  it('duplicates a host configuration into the create form for quick editing', () => {
    renderHostManager()

    const duplicateButtons = screen.getAllByTitle('复制')
    fireEvent.click(duplicateButtons[0])

    expect(screen.getByText('复制主机')).toBeInTheDocument()

    const nameInput = screen.getByPlaceholderText('例如: 生产服务器') as HTMLInputElement
    const hostInput = screen.getByPlaceholderText('例如: 192.168.1.100 或 example.com') as HTMLInputElement
    const userInput = screen.getByPlaceholderText('例如: root') as HTMLInputElement

    expect(nameInput.value).toBe('Production Server (副本)')
    expect(hostInput.value).toBe('prod.example.com')
    expect(userInput.value).toBe('root')

    // 修改主机地址后保存为新主机
    fireEvent.change(nameInput, { target: { value: 'Production Server 2' } })
    fireEvent.change(hostInput, { target: { value: 'prod2.example.com' } })
    fireEvent.click(screen.getByText('添加'))

    expect(mockOnUpdateHost).not.toHaveBeenCalled()
    expect(mockOnCreateHost).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Production Server 2',
        host: 'prod2.example.com',
        port: 2222,
        username: 'root',
        password: 'secret',
        group: 'Production',
        tags: ['production', 'web']
      })
    )
  })

  it('filters hosts by search query and group chips', () => {
    renderHostManager()

    // 搜索框默认隐藏，点击搜索图标后展开
    expect(screen.queryByPlaceholderText('搜索主机...')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTitle('搜索主机...'))

    const searchInput = screen.getByPlaceholderText('搜索主机...')
    fireEvent.change(searchInput, { target: { value: 'db.example' } })

    expect(screen.queryByText('Production Server')).not.toBeInTheDocument()
    expect(screen.getByText('Database Server')).toBeInTheDocument()

    // Clear search and filter by group
    fireEvent.change(searchInput, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Production' }))

    expect(screen.getByText('Production Server')).toBeInTheDocument()
    expect(screen.queryByText('Database Server')).not.toBeInTheDocument()
  })

  it('calls onConnect when host item is clicked', () => {
    renderHostManager()

    fireEvent.click(screen.getByText('Production Server'))
    expect(mockOnConnect).toHaveBeenCalledWith('1')
  })

  it('calls onRefresh when refresh button is clicked', () => {
    renderHostManager()

    fireEvent.click(screen.getByTitle('刷新'))
    expect(mockOnRefresh).toHaveBeenCalled()
  })

  it('shows empty state when no hosts match search', () => {
    renderHostManager()

    fireEvent.click(screen.getByTitle('搜索主机...'))
    const searchInput = screen.getByPlaceholderText('搜索主机...')
    fireEvent.change(searchInput, { target: { value: 'nonexistent' } })

    expect(screen.getByText('未找到主机')).toBeInTheDocument()
    expect(screen.getByText('没有匹配的搜索结果')).toBeInTheDocument()
  })

  it('shows empty state when no hosts exist', () => {
    renderHostManager([])

    expect(screen.getByText('未找到主机')).toBeInTheDocument()
    expect(screen.getByText('点击 + 添加第一个主机')).toBeInTheDocument()
  })

  it('toggles host pin state and sorts pinned hosts first', () => {
    const hostsWithPin: HostConfig[] = [
      { ...mockHosts[0], pinned: false },
      { ...mockHosts[1], pinned: true }
    ]

    renderHostManager(hostsWithPin)

    const headings = screen.getAllByRole('heading', { level: 3 })
    expect(headings[0]).toHaveTextContent('Database Server')
    expect(headings[1]).toHaveTextContent('Production Server')
    expect(screen.getByText('已置顶')).toBeInTheDocument()

    fireEvent.click(screen.getByTitle('取消置顶'))
    expect(mockOnUpdateHost).toHaveBeenCalledWith(
      expect.objectContaining({ id: '2', pinned: false })
    )
  })

  it('sorts hosts by name, created time, and recent visit time', () => {
    const history = [
      { hostId: '1', timestamp: 5000 },
      { hostId: '2', timestamp: 9000 }
    ]

    render(
      <LocaleProvider locale="zh-CN">
        <HostManager
          hosts={mockHosts}
          themeColors={themeColors}
          connectionHistory={history}
          onCreateHost={mockOnCreateHost}
          onUpdateHost={mockOnUpdateHost}
          onDeleteHost={mockOnDeleteHost}
          onReorderHosts={mockOnReorderHosts}
          onConnect={mockOnConnect}
          onRefresh={mockOnRefresh}
        />
      </LocaleProvider>
    )

    // 按名称升序：Database Server 在 Production Server 前
    fireEvent.click(screen.getByRole('button', { name: /名称/ }))
    let headings = screen.getAllByRole('heading', { level: 3 })
    expect(headings[0]).toHaveTextContent('Database Server')
    expect(headings[1]).toHaveTextContent('Production Server')

    // 再次点击名称切换为降序
    fireEvent.click(screen.getByRole('button', { name: /名称/ }))
    headings = screen.getAllByRole('heading', { level: 3 })
    expect(headings[0]).toHaveTextContent('Production Server')
    expect(headings[1]).toHaveTextContent('Database Server')

    // 按创建时间倒序：id=2 (2000) 在 id=1 (1000) 前
    fireEvent.click(screen.getByRole('button', { name: /创建时间/ }))
    headings = screen.getAllByRole('heading', { level: 3 })
    expect(headings[0]).toHaveTextContent('Database Server')

    // 按最近访问时间倒序：id=2 (9000) 在 id=1 (5000) 前
    fireEvent.click(screen.getByRole('button', { name: /最近访问/ }))
    headings = screen.getAllByRole('heading', { level: 3 })
    expect(headings[0]).toHaveTextContent('Database Server')
  })
})
