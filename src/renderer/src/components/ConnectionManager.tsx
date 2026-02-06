import React from 'react'
import { HostConfig, ConnectionInstance } from '../../../shared/types'

interface ConnectionManagerProps {
  connections: ConnectionInstance[]
  hosts: HostConfig[]
  onDisconnect: (connectionId: string) => void
  onConnect: (hostId: string) => void
  onSelectConnection: (connectionId: string) => void
}

export function ConnectionManager({
  connections,
  hosts,
  onDisconnect,
  onConnect,
  onSelectConnection
}: ConnectionManagerProps): React.ReactElement {
  const getHostForConnection = (connection: ConnectionInstance): HostConfig | undefined => {
    return hosts.find(host => host.id === connection.hostId)
  }

  const getStatusColor = (status: ConnectionInstance['status']): string => {
    switch (status) {
      case 'connected':
        return 'bg-green-500'
      case 'connecting':
      case 'reconnecting':
        return 'bg-yellow-500'
      case 'disconnected':
        return 'bg-gray-500'
      case 'error':
        return 'bg-red-500'
      default:
        return 'bg-gray-500'
    }
  }

  const getStatusText = (status: ConnectionInstance['status']): string => {
    switch (status) {
      case 'connected':
        return '已连接'
      case 'connecting':
        return '连接中'
      case 'reconnecting':
        return '重新连接中'
      case 'disconnected':
        return '已断开'
      case 'error':
        return '错误'
      default:
        return status
    }
  }

  const formatDuration = (start?: number, end?: number): string => {
    if (!start) return 'N/A'
    
    const endTime = end || Date.now()
    const duration = Math.floor((endTime - start) / 1000)
    
    if (duration < 60) {
      return `${duration}s`
    } else if (duration < 3600) {
      const minutes = Math.floor(duration / 60)
      const seconds = duration % 60
      return `${minutes}m ${seconds}s`
    } else {
      const hours = Math.floor(duration / 3600)
      const minutes = Math.floor((duration % 3600) / 60)
      return `${hours}h ${minutes}m`
    }
  }

  return (
    <div className="h-full p-6 overflow-y-auto">
       <div className="mb-6">
        <h2 className="text-2xl font-bold text-white">连接管理</h2>
        <p className="text-gray-400">管理您的SSH连接状态</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="card p-4">
          <div className="text-2xl font-bold text-white mb-1">
            {connections.length}
          </div>
           <div className="text-sm text-gray-400">总连接数</div>
        </div>
        
        <div className="card p-4">
          <div className="text-2xl font-bold text-green-500 mb-1">
            {connections.filter(c => c.status === 'connected').length}
          </div>
           <div className="text-sm text-gray-400">活跃连接</div>
        </div>
        
        <div className="card p-4">
          <div className="text-2xl font-bold text-yellow-500 mb-1">
            {connections.filter(c => c.status === 'connecting').length}
          </div>
           <div className="text-sm text-gray-400">连接中</div>
        </div>
        
        <div className="card p-4">
          <div className="text-2xl font-bold text-red-500 mb-1">
            {connections.filter(c => c.status === 'error').length}
          </div>
           <div className="text-sm text-gray-400">错误连接</div>
        </div>
      </div>

      {/* Connections List */}
      <div className="space-y-4">
        {connections.map(connection => {
          const host = getHostForConnection(connection)
          
          return (
            <div key={connection.id} className="card p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <div className={`w-3 h-3 rounded-full ${getStatusColor(connection.status)}`} />
                    <h3 className="font-medium text-white">
                      {host?.name || 'Unknown Host'}
                    </h3>
                    <span className={`px-2 py-1 text-xs rounded ${getStatusColor(connection.status)} text-white`}>
                      {getStatusText(connection.status)}
                    </span>
                  </div>
                  
                  {host && (
                    <p className="text-sm text-gray-400">
                      {host.host}:{host.port} • {host.username}
                    </p>
                  )}
                  
                  {connection.error && (
                    <p className="text-sm text-red-400 mt-2">
                      Error: {connection.error}
                    </p>
                  )}
                </div>
                
                <div className="text-right">
                   <div className="text-sm text-gray-400 mb-1">
                    创建: {new Date(connection.createdAt).toLocaleTimeString()}
                  </div>
                  {connection.connectedAt && (
                     <div className="text-sm text-gray-400">
                      时长: {formatDuration(connection.connectedAt, connection.disconnectedAt)}
                    </div>
                  )}
                </div>
              </div>
              
              <div className="flex space-x-2">
                {connection.status === 'disconnected' && host && (
                  <button
                    className="btn btn-primary flex-1"
                    onClick={() => onConnect(host.id)}
                   >
                    重新连接
                  </button>
                )}
                
                {connection.status === 'connected' && (
                  <button
                    className="btn btn-primary flex-1"
                    onClick={() => onSelectConnection(connection.id)}
                   >
                    打开终端
                  </button>
                )}
                
                {(connection.status === 'connected' || connection.status === 'connecting') && (
                  <button
                    className="btn btn-danger"
                    onClick={() => onDisconnect(connection.id)}
                   >
                    断开连接
                  </button>
                )}
                
                {connection.status === 'error' && host && (
                  <button
                    className="btn btn-primary flex-1"
                    onClick={() => onConnect(host.id)}
                   >
                    重试
                  </button>
                )}
              </div>
            </div>
          )
        })}
        
        {connections.length === 0 && (
          <div className="text-center py-12">
            <div className="text-4xl mb-4">🔌</div>
             <h3 className="text-xl font-medium text-gray-300 mb-2">暂无活跃连接</h3>
            <p className="text-gray-500">
              从主机管理标签页连接主机以开始使用
            </p>
          </div>
        )}
      </div>
    </div>
  )
}