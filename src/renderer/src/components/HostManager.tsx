import React, { useState } from 'react'
import { HostConfig } from '../../../shared/types'
import { ThemeColors } from '../../../shared/terminal-themes'
import { useLocale } from '../LocaleContext'

interface HostManagerProps {
  hosts: HostConfig[]
  themeColors: ThemeColors
  connectionHistory?: Array<{ hostId: string; timestamp: number }>
  onCreateHost: (hostData: Omit<HostConfig, 'id' | 'createdAt' | 'updatedAt' | 'tags'>) => void
  onUpdateHost: (hostData: HostConfig) => void
  onDeleteHost: (hostId: string) => void
  onConnect: (hostId: string) => void
  onRefresh: () => void
}

function HostManagerComponent({ 
  hosts,
  themeColors: tc,
  connectionHistory,
  onCreateHost, 
  onUpdateHost,
  onDeleteHost,
  onConnect, 
  onRefresh 
}: HostManagerProps): React.ReactElement {
  const { t } = useLocale()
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

  const filteredHosts = React.useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const recentHistory = (connectionHistory || []).filter(h => h.timestamp > sevenDaysAgo)

    // 统计每个主机最近7天的使用次数
    const usageCount = new Map<string, number>()
    for (const entry of recentHistory) {
      usageCount.set(entry.hostId, (usageCount.get(entry.hostId) || 0) + 1)
    }

    return hosts
      .filter(host =>
        host.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        host.host.toLowerCase().includes(searchQuery.toLowerCase()) ||
        host.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        host.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
      )
      .sort((a, b) => (usageCount.get(b.id) || 0) - (usageCount.get(a.id) || 0))
  }, [hosts, searchQuery, connectionHistory])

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
      <div className="p-4 border-b" style={{ borderColor: tc.border }}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold" style={{ color: tc.text }}>{t.hostManager.title}</h2>
          <div className="flex items-center space-x-2">
            <button
              className="p-2 rounded"
              style={{ color: tc.muted }}
              onClick={onRefresh}
              title={t.hostManager.refresh}
            >
              ↻
            </button>
            <button
              className="p-2 rounded"
              style={{ color: tc.muted }}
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
              title={t.hostManager.addHost}
            >
              +
            </button>
          </div>
        </div>
        
        {/* 搜索框 */}
        <div className="mb-2">
          <input
            type="text"
            placeholder={t.hostManager.search}
            className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
            style={{
              backgroundColor: tc.inputBg,
              borderColor: tc.border,
              color: tc.text
            }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* 主机表单模态框 */}
      {showForm && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto m-4" style={{ backgroundColor: tc.header }}>
            <div className="p-4 border-b" style={{ borderColor: tc.border }}>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium" style={{ color: tc.text }}>
                  {editingHost ? t.hostManager.editHost : t.hostManager.addHost}
                </h3>
                <button
                  style={{ color: tc.muted }}
                  onClick={resetForm}
                >
                  ✕
                </button>
              </div>
            </div>
            
            <div className="p-4">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: tc.text }}>
                    {t.hostManager.form.name} *
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                    style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                    placeholder={t.hostManager.form.namePlaceholder}
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: tc.text }}>
                    {t.hostManager.form.host} *
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                    style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                    placeholder={t.hostManager.form.hostPlaceholder}
                    value={formData.host}
                    onChange={(e) => setFormData(prev => ({ ...prev, host: e.target.value }))}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1" style={{ color: tc.text }}>
                      {t.hostManager.form.port}
                    </label>
                    <input
                      type="number"
                      className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                      style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                      value={formData.port}
                      onChange={(e) => setFormData(prev => ({ ...prev, port: parseInt(e.target.value) || 22 }))}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-1" style={{ color: tc.text }}>
                      {t.hostManager.form.username} *
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                      style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                      placeholder={t.hostManager.form.usernamePlaceholder}
                      value={formData.username}
                      onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: tc.text }}>
                    {t.hostManager.form.password}
                  </label>
                  <input
                    type="password"
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                    style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                    placeholder={t.hostManager.form.passwordPlaceholder}
                    value={formData.password}
                    onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: tc.text }}>
                    {t.hostManager.form.group}
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                    style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                    placeholder={t.hostManager.form.groupPlaceholder}
                    value={formData.group}
                    onChange={(e) => setFormData(prev => ({ ...prev, group: e.target.value }))}
                  />
                </div>
                
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium" style={{ color: tc.text }}>
                      {t.hostManager.form.tags}
                    </label>
                    <button
                      type="button"
                      className="text-sm"
                      style={{ color: tc.accent }}
                      onClick={handleAddTag}
                    >
                      {t.hostManager.form.addTag}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {formData.tags.map(tag => (
                      <span
                        key={tag}
                        className="inline-flex items-center px-2 py-1 rounded-full text-xs"
                        style={{ backgroundColor: tc.surface, color: tc.text }}
                      >
                        {tag}
                        <button
                          type="button"
                          className="ml-1"
                          style={{ color: tc.muted }}
                          onClick={() => handleRemoveTag(tag)}
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                    {formData.tags.length === 0 && (
                      <span className="text-sm" style={{ color: tc.subtle }}>{t.hostManager.form.noTags}</span>
                    )}
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: tc.text }}>
                    {t.hostManager.form.privateKey}
                  </label>
                  <textarea
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none h-24 font-mono"
                    style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                    placeholder={t.hostManager.form.privateKeyPlaceholder}
                    value={formData.privateKey}
                    onChange={(e) => setFormData(prev => ({ ...prev, privateKey: e.target.value }))}
                  />
                </div>
                
                {formData.privateKey && (
                  <div>
                    <label className="block text-sm font-medium mb-1" style={{ color: tc.text }}>
                      {t.hostManager.form.passphrase}
                    </label>
                    <input
                      type="password"
                      className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                      style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                      placeholder={t.hostManager.form.passphrasePlaceholder}
                      value={formData.passphrase}
                      onChange={(e) => setFormData(prev => ({ ...prev, passphrase: e.target.value }))}
                    />
                  </div>
                )}
              </div>
              
              <div className="flex justify-end space-x-3 mt-6">
                <button
                  className="px-4 py-2 text-sm rounded"
                  style={{ backgroundColor: tc.surface, color: tc.text }}
                  onClick={resetForm}
                >
                  {t.hostManager.cancel}
                </button>
                <button
                  className="px-4 py-2 text-sm rounded text-white disabled:opacity-50"
                  style={{ backgroundColor: tc.accent }}
                  onClick={handleSaveHost}
                  disabled={!formData.name || !formData.host || !formData.username}
                >
                  {editingHost ? t.hostManager.save : t.hostManager.add}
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
            className="p-3 border-b cursor-pointer group"
            style={{ borderColor: tc.border }}
            onClick={() => onConnect(host.id)}
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1">
                <div className="flex items-center">
                  <div className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: tc.success }}></div>
                  <h3 className="font-medium truncate" style={{ color: tc.text }}>{host.name}</h3>
                </div>
                <p className="text-xs truncate" style={{ color: tc.muted }}>{host.host}:{host.port}</p>
              </div>
              <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  className="p-1 rounded"
                  style={{ color: tc.muted }}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleEditHost(host)
                  }}
                  title={t.hostManager.edit}
                >
                  ✏️
                </button>
                <button
                  className="p-1 rounded"
                  style={{ color: tc.muted }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowDeleteConfirm(host.id)
                  }}
                  title={t.hostManager.delete}
                >
                  🗑️
                </button>
              </div>
            </div>
            
            <div className="mb-2">
              <p className="text-xs" style={{ color: tc.text }}>
                <span style={{ color: tc.subtle }}>{t.hostManager.user}: </span>
                {host.username}
              </p>
              <p className="text-xs" style={{ color: tc.text }}>
                <span style={{ color: tc.subtle }}>{t.hostManager.auth}: </span>
                {host.password ? t.hostManager.authType.password : host.privateKey ? t.hostManager.authType.key : t.hostManager.authType.none}
              </p>
            </div>
            
            <div className="flex items-center justify-between">
              {host.group && (
                <span className="px-2 py-1 text-xs rounded" style={{ backgroundColor: tc.surface, color: tc.text }}>
                  {host.group}
                </span>
              )}
              <span className="text-xs" style={{ color: tc.subtle }}>
                {new Date(host.updatedAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        ))}
        
        {filteredHosts.length === 0 && (
          <div className="p-8 text-center">
            <div className="text-3xl mb-3">📁</div>
            <h3 className="text-sm font-medium mb-1" style={{ color: tc.text }}>{t.hostManager.noHosts}</h3>
            <p className="text-xs" style={{ color: tc.subtle }}>
              {searchQuery ? t.hostManager.noHostsSearch : t.hostManager.noHostsEmpty}
            </p>
          </div>
        )}
      </div>

      {/* 删除确认对话框 */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="rounded-lg p-6 max-w-md m-4" style={{ backgroundColor: tc.header }}>
            <h3 className="text-lg font-medium mb-4" style={{ color: tc.text }}>{t.hostManager.confirmDelete}</h3>
            <p className="mb-6" style={{ color: tc.text }}>{t.hostManager.confirmDeleteMsg}</p>
            <div className="flex justify-end space-x-3">
              <button
                className="px-4 py-2 text-sm rounded"
                style={{ backgroundColor: tc.surface, color: tc.text }}
                onClick={() => setShowDeleteConfirm(null)}
              >
                {t.hostManager.cancel}
              </button>
              <button
                className="px-4 py-2 text-sm rounded text-white"
                style={{ backgroundColor: tc.danger }}
                onClick={() => handleDeleteHost(showDeleteConfirm)}
              >
                {t.hostManager.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
} 

export const HostManager = React.memo(HostManagerComponent)