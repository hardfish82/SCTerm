import React, { useState } from 'react'
import { HostConfig } from '../../../shared/types'

interface HostManagerProps {
  hosts: HostConfig[]
  onCreateHost: (hostData: Omit<HostConfig, 'id' | 'createdAt' | 'updatedAt' | 'tags'>) => void
  onUpdateHost: (hostData: HostConfig) => void
  onDeleteHost: (hostId: string) => void
  onConnect: (hostId: string) => void
  onRefresh: () => void
}

function HostManagerComponent({ 
  hosts, 
  onCreateHost, 
  onUpdateHost,
  onDeleteHost,
  onConnect, 
  onRefresh 
}: HostManagerProps): React.ReactElement {
  const [showForm, setShowForm] = useState(false)
  const [editingHost, setEditingHost] = useState<HostConfig | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null)
  
  const [formData, setFormData] = useState({
    name: '',
    host: '',
    port: 22,
    username: '',
    password: '',
    privateKey: '',
    passphrase: '',
    group: '',
    tags: [] as string[]
  })

  const filteredHosts = React.useMemo(() => 
    hosts.filter(host =>
      host.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      host.host.toLowerCase().includes(searchQuery.toLowerCase()) ||
      host.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      host.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
    ),
    [hosts, searchQuery]
  )

  const handleEditHost = (host: HostConfig) => {
    setEditingHost(host)
    setFormData({
      name: host.name,
      host: host.host,
      port: host.port,
      username: host.username,
      password: host.password || '',
      privateKey: host.privateKey || '',
      passphrase: host.passphrase || '',
      group: host.group || '',
      tags: host.tags || []
    })
    setShowForm(true)
  }

  const handleSaveHost = () => {
    const hostData = {
      ...formData,
      port: parseInt(formData.port.toString()) || 22,
      tags: formData.tags.filter(tag => tag.trim() !== '')
    }

    if (editingHost) {
      onUpdateHost({
        ...editingHost,
        ...hostData,
        updatedAt: Date.now()
      })
    } else {
      onCreateHost(hostData)
    }

    resetForm()
  }

  const handleDeleteHost = (hostId: string) => {
    onDeleteHost(hostId)
    setShowDeleteConfirm(null)
  }

  const handleAddTag = () => {
    const tag = prompt('添加标签')
    if (tag && tag.trim()) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, tag.trim()]
      }))
    }
  }

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }))
  }

  const resetForm = () => {
    setFormData({
      name: '',
      host: '',
      port: 22,
      username: '',
      password: '',
      privateKey: '',
      passphrase: '',
      group: '',
      tags: []
    })
    setEditingHost(null)
    setShowForm(false)
  }

  return (
    <div className="h-full flex flex-col">
      {/* 侧边栏头部 */}
      <div className="p-4 border-b border-gray-700">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white">主机列表</h2>
          <div className="flex items-center space-x-2">
            <button
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded"
              onClick={onRefresh}
              title="刷新"
            >
              ↻
            </button>
            <button
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded"
              onClick={() => {
                setEditingHost(null)
                setFormData({
                  name: '',
                  host: '',
                  port: 22,
                  username: '',
                  password: '',
                  privateKey: '',
                  passphrase: '',
                  group: '',
                  tags: []
                })
                setShowForm(true)
              }}
              title="添加主机"
            >
              +
            </button>
          </div>
        </div>
        
        {/* 搜索框 */}
        <div className="mb-2">
          <input
            type="text"
            placeholder="搜索主机..."
            className="input w-full text-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* 主机表单模态框 */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto m-4">
            <div className="p-4 border-b border-gray-700">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-white">
                  {editingHost ? '编辑主机' : '添加主机'}
                </h3>
                <button
                  className="text-gray-400 hover:text-white"
                  onClick={resetForm}
                >
                  ✕
                </button>
              </div>
            </div>
            
            <div className="p-4">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    主机名称 *
                  </label>
                  <input
                    type="text"
                    className="input w-full"
                    placeholder="e.g., Production Server"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    主机地址 *
                  </label>
                  <input
                    type="text"
                    className="input w-full"
                    placeholder="e.g., 192.168.1.100 or example.com"
                    value={formData.host}
                    onChange={(e) => setFormData(prev => ({ ...prev, host: e.target.value }))}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      端口
                    </label>
                    <input
                      type="number"
                      className="input w-full"
                      value={formData.port}
                      onChange={(e) => setFormData(prev => ({ ...prev, port: parseInt(e.target.value) || 22 }))}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      用户名 *
                    </label>
                    <input
                      type="text"
                      className="input w-full"
                      placeholder="e.g., root"
                      value={formData.username}
                      onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    密码
                  </label>
                  <input
                    type="password"
                    className="input w-full"
                    placeholder="留空使用密钥认证"
                    value={formData.password}
                    onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    分组
                  </label>
                  <input
                    type="text"
                    className="input w-full"
                    placeholder="e.g., Production, Development"
                    value={formData.group}
                    onChange={(e) => setFormData(prev => ({ ...prev, group: e.target.value }))}
                  />
                </div>
                
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-300">
                      标签
                    </label>
                    <button
                      type="button"
                      className="text-sm text-primary-400 hover:text-primary-300"
                      onClick={handleAddTag}
                    >
                      添加标签
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {formData.tags.map(tag => (
                      <span
                        key={tag}
                        className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-700 text-gray-300"
                      >
                        {tag}
                        <button
                          type="button"
                          className="ml-1 text-gray-400 hover:text-white"
                          onClick={() => handleRemoveTag(tag)}
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                    {formData.tags.length === 0 && (
                      <span className="text-gray-500 text-sm">暂无标签</span>
                    )}
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    私钥 (可选)
                  </label>
                  <textarea
                    className="input w-full h-24 font-mono text-sm"
                    placeholder="粘贴私钥内容..."
                    value={formData.privateKey}
                    onChange={(e) => setFormData(prev => ({ ...prev, privateKey: e.target.value }))}
                  />
                </div>
                
                {formData.privateKey && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      私钥密码 (可选)
                    </label>
                    <input
                      type="password"
                      className="input w-full"
                      placeholder="私钥密码"
                      value={formData.passphrase}
                      onChange={(e) => setFormData(prev => ({ ...prev, passphrase: e.target.value }))}
                    />
                  </div>
                )}
              </div>
              
              <div className="flex justify-end space-x-3 mt-6">
                <button
                  className="px-4 py-2 text-sm bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                  onClick={resetForm}
                >
                  取消
                </button>
                <button
                  className="px-4 py-2 text-sm bg-primary-600 hover:bg-primary-700 rounded text-white disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={handleSaveHost}
                  disabled={!formData.name || !formData.host || !formData.username}
                >
                  {editingHost ? '保存' : '添加'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 主机列表 */}
      <div className="flex-1 overflow-y-auto">
        {filteredHosts.map(host => (
          <div
            key={host.id}
            className="p-3 border-b border-gray-700 hover:bg-gray-800 cursor-pointer group"
            onClick={() => onConnect(host.id)}
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1">
                <div className="flex items-center">
                  <div className="w-2 h-2 rounded-full bg-green-500 mr-2"></div>
                  <h3 className="font-medium text-white truncate">{host.name}</h3>
                </div>
                <p className="text-xs text-gray-400 truncate">{host.host}:{host.port}</p>
              </div>
              <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  className="p-1 text-gray-400 hover:text-white hover:bg-gray-700 rounded"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleEditHost(host)
                  }}
                  title="编辑"
                >
                  ✏️
                </button>
                <button
                  className="p-1 text-gray-400 hover:text-red-400 hover:bg-gray-700 rounded"
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowDeleteConfirm(host.id)
                  }}
                  title="删除"
                >
                  🗑️
                </button>
              </div>
            </div>
            
            <div className="mb-2">
              <p className="text-xs text-gray-300">
                <span className="text-gray-500">用户: </span>
                {host.username}
              </p>
              <p className="text-xs text-gray-300">
                <span className="text-gray-500">认证: </span>
                {host.password ? '密码' : host.privateKey ? '密钥' : '无'}
              </p>
            </div>
            
            <div className="flex items-center justify-between">
              {host.group && (
                <span className="px-2 py-1 text-xs rounded bg-gray-700 text-gray-300">
                  {host.group}
                </span>
              )}
              <span className="text-xs text-gray-500">
                {new Date(host.updatedAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        ))}
        
        {filteredHosts.length === 0 && (
          <div className="p-8 text-center">
            <div className="text-3xl mb-3">📁</div>
            <h3 className="text-sm font-medium text-gray-300 mb-1">未找到主机</h3>
            <p className="text-xs text-gray-500">
              {searchQuery ? '没有匹配的搜索结果' : '点击 + 添加第一个主机'}
            </p>
          </div>
        )}
      </div>

      {/* 删除确认对话框 */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg p-6 max-w-md m-4">
            <h3 className="text-lg font-medium text-white mb-4">确认删除</h3>
            <p className="text-gray-300 mb-6">确定要删除此主机配置吗？此操作不可恢复。</p>
            <div className="flex justify-end space-x-3">
              <button
                className="px-4 py-2 text-sm bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                onClick={() => setShowDeleteConfirm(null)}
              >
                取消
              </button>
              <button
                className="px-4 py-2 text-sm bg-red-600 hover:bg-red-700 rounded text-white"
                onClick={() => handleDeleteHost(showDeleteConfirm)}
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export const HostManager = React.memo(HostManagerComponent)