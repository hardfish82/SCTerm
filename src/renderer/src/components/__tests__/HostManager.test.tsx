import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { HostManager } from '../HostManager'
import { HostConfig } from '../../../../shared/types'

const mockHosts: HostConfig[] = [
  {
    id: '1',
    name: 'Production Server',
    host: 'prod.example.com',
    port: 22,
    username: 'root',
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
    tags: ['database', 'production'],
    createdAt: 2000,
    updatedAt: 2000
  }
]

describe('HostManager', () => {
  const mockOnCreateHost = jest.fn()
  const mockOnConnect = jest.fn()
  const mockOnRefresh = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders host list correctly', () => {
    render(
      <HostManager
        hosts={mockHosts}
        onCreateHost={mockOnCreateHost}
        onConnect={mockOnConnect}
        onRefresh={mockOnRefresh}
      />
    )

    expect(screen.getByText('Host Management')).toBeInTheDocument()
    expect(screen.getByText('Production Server')).toBeInTheDocument()
    expect(screen.getByText('Database Server')).toBeInTheDocument()
    expect(screen.getByText('prod.example.com:22')).toBeInTheDocument()
    expect(screen.getByText('db.example.com:22')).toBeInTheDocument()
  })

  it('shows create host form when add button is clicked', () => {
    render(
      <HostManager
        hosts={mockHosts}
        onCreateHost={mockOnCreateHost}
        onConnect={mockOnConnect}
        onRefresh={mockOnRefresh}
      />
    )

    fireEvent.click(screen.getByText('Add Host'))
    
    expect(screen.getByText('Add New Host')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('e.g., Production Server')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('e.g., 192.168.1.100 or example.com')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('e.g., root')).toBeInTheDocument()
  })

  it('filters hosts based on search query', () => {
    render(
      <HostManager
        hosts={mockHosts}
        onCreateHost={mockOnCreateHost}
        onConnect={mockOnConnect}
        onRefresh={mockOnRefresh}
      />
    )

    const searchInput = screen.getByPlaceholderText('Search hosts by name, host, username, or tags...')
    fireEvent.change(searchInput, { target: { value: 'production' } })

    expect(screen.getByText('Production Server')).toBeInTheDocument()
    expect(screen.queryByText('Database Server')).toBeInTheDocument() // Should still show because it has 'production' tag
  })

  it('calls onConnect when connect button is clicked', () => {
    render(
      <HostManager
        hosts={mockHosts}
        onCreateHost={mockOnCreateHost}
        onConnect={mockOnConnect}
        onRefresh={mockOnRefresh}
      />
    )

    const connectButtons = screen.getAllByText('Connect')
    fireEvent.click(connectButtons[0])

    expect(mockOnConnect).toHaveBeenCalledWith('1')
  })

  it('calls onRefresh when refresh button is clicked', () => {
    render(
      <HostManager
        hosts={mockHosts}
        onCreateHost={mockOnCreateHost}
        onConnect={mockOnConnect}
        onRefresh={mockOnRefresh}
      />
    )

    fireEvent.click(screen.getByText('Refresh'))
    expect(mockOnRefresh).toHaveBeenCalled()
  })

  it('shows empty state when no hosts match search', () => {
    render(
      <HostManager
        hosts={mockHosts}
        onCreateHost={mockOnCreateHost}
        onConnect={mockOnConnect}
        onRefresh={mockOnRefresh}
      />
    )

    const searchInput = screen.getByPlaceholderText('Search hosts by name, host, username, or tags...')
    fireEvent.change(searchInput, { target: { value: 'nonexistent' } })

    expect(screen.getByText('No Hosts Found')).toBeInTheDocument()
    expect(screen.getByText('No hosts match your search')).toBeInTheDocument()
  })

  it('shows empty state when no hosts exist', () => {
    render(
      <HostManager
        hosts={[]}
        onCreateHost={mockOnCreateHost}
        onConnect={mockOnConnect}
        onRefresh={mockOnRefresh}
      />
    )

    expect(screen.getByText('No Hosts Found')).toBeInTheDocument()
    expect(screen.getByText('Add your first host to get started')).toBeInTheDocument()
  })
})