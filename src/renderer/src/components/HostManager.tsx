import React, { useState } from 'react'
import { CreateHostInput, HostConfig } from '../../../shared/types'
import { ThemeColors } from '../../../shared/terminal-themes'
import { useLocale } from '../LocaleContext'

interface HostManagerProps {
  hosts: HostConfig[]
  themeColors: ThemeColors
  connectionHistory?: Array<{ hostId: string; timestamp: number }>
  onCreateHost: (hostData: CreateHostInput) => void
  onUpdateHost: (hostData: HostConfig) => void
  onDeleteHost: (hostId: string) => void
  onReorderHosts?: (orderedIds: string[]) => void
  onConnect: (hostId: string) => void
  onRefresh: () => void
}

type HostSortBy = 'custom' | 'recent' | 'name' | 'createdAt'
type SortOrder = 'asc' | 'desc'

const EMPTY_FORM = {
  name: '',
  host: '',
  port: 22,
  username: '',
  password: '',
  privateKey: '',
  passphrase: '',
  group: '',
  tags: [] as string[]
}

function HostManagerComponent({
  hosts,
  themeColors: tc,
  connectionHistory,
  onCreateHost,
  onUpdateHost,
  onDeleteHost,
  onReorderHosts,
  onConnect,
  onRefresh
}: HostManagerProps): React.ReactElement {
  const { t } = useLocale()
  const [showForm, setShowForm] = useState(false)
  const [editingHost, setEditingHost] = useState<HostConfig | null>(null)
  const [isDuplicating, setIsDuplicating] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedGroup, setSelectedGroup] = useState<string>('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null)
  const [tagInput, setTagInput] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [draggingHostId, setDraggingHostId] = useState<string | null>(null)
  const [dragOverHostId, setDragOverHostId] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<HostSortBy>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('hostManagerSortBy') : null
    if (saved === 'custom' || saved === 'recent' || saved === 'name' || saved === 'createdAt') {
      return saved
    }
    return 'custom'
  })
  const [sortOrder, setSortOrder] = useState<SortOrder>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('hostManagerSortOrder') : null
    return saved === 'asc' || saved === 'desc' ? saved : 'desc'
  })

  const [formData, setFormData] = useState(EMPTY_FORM)

  const handleSortClick = (field: HostSortBy) => {
    let nextOrder: SortOrder
    if (sortBy === field) {
      if (field === 'custom') return
      nextOrder = sortOrder === 'asc' ? 'desc' : 'asc'
    } else {
      nextOrder = field === 'name' ? 'asc' : 'desc'
    }
    setSortBy(field)
    setSortOrder(nextOrder)
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('hostManagerSortBy', field)
      localStorage.setItem('hostManagerSortOrder', nextOrder)
    }
  }

  const availableGroups = React.useMemo(() => {
    const groups = new Set<string>()
    for (const host of hosts) {
      if (host.group && host.group.trim()) {
        groups.add(host.group.trim())
      }
    }
    return Array.from(groups).sort()
  }, [hosts])

  const filteredHosts = React.useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const history = connectionHistory || []
    const recentHistory = history.filter(h => h.timestamp > sevenDaysAgo)

    // 统计每个主机最近7天的使用次数 & 最近一次访问时间
    const usageCount = new Map<string, number>()
    for (const entry of recentHistory) {
      usageCount.set(entry.hostId, (usageCount.get(entry.hostId) || 0) + 1)
    }

    const lastVisited = new Map<string, number>()
    for (const entry of history) {
      const prev = lastVisited.get(entry.hostId) || 0
      if (entry.timestamp > prev) {
        lastVisited.set(entry.hostId, entry.timestamp)
      }
    }

    const query = searchQuery.trim().toLowerCase()
    const dir = sortOrder === 'asc' ? 1 : -1

    return hosts
      .filter(host => {
        if (selectedGroup && host.group !== selectedGroup) {
          return false
        }
        if (!query) return true
        return (
          host.name.toLowerCase().includes(query) ||
          host.host.toLowerCase().includes(query) ||
          host.username.toLowerCase().includes(query) ||
          (host.group && host.group.toLowerCase().includes(query)) ||
          host.tags.some(tag => tag.toLowerCase().includes(query))
        )
      })
      .sort((a, b) => {
        // 1. 置顶主机始终排在最前
        const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
        if (pinDiff !== 0) return pinDiff

        // 2. 按选定的排序维度排序
        if (sortBy === 'name') {
          return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) * dir
        }

        if (sortBy === 'createdAt') {
          const diff = (a.createdAt || 0) - (b.createdAt || 0)
          if (diff !== 0) return diff * dir
          return a.name.localeCompare(b.name)
        }

        if (sortBy === 'recent') {
          const aTime = lastVisited.get(a.id) || 0
          const bTime = lastVisited.get(b.id) || 0
          if (aTime !== bTime) return (aTime - bTime) * dir
          return (b.createdAt || 0) - (a.createdAt || 0)
        }

        // 默认（custom）：若已手动拖拽排序，优先遵循 sortOrder；否则按最近 7 天频次倒序
        const aHasOrder = typeof a.sortOrder === 'number'
        const bHasOrder = typeof b.sortOrder === 'number'
        if (aHasOrder && bHasOrder && a.sortOrder !== b.sortOrder) {
          return (a.sortOrder as number) - (b.sortOrder as number)
        }
        if (aHasOrder !== bHasOrder) {
          return aHasOrder ? -1 : 1
        }

        return (usageCount.get(b.id) || 0) - (usageCount.get(a.id) || 0)
      })
  }, [hosts, searchQuery, selectedGroup, connectionHistory, sortBy, sortOrder])

  const handleTogglePin = (host: HostConfig) => {
    onUpdateHost({
      ...host,
      pinned: !host.pinned,
      updatedAt: Date.now()
    })
  }

  const handleDropHost = (targetHostId: string) => {
    if (!draggingHostId || draggingHostId === targetHostId) {
      setDraggingHostId(null)
      setDragOverHostId(null)
      return
    }

    const draggedHost = hosts.find((h) => h.id === draggingHostId)
    const targetHost = hosts.find((h) => h.id === targetHostId)
    if (!draggedHost || !targetHost) {
      setDraggingHostId(null)
      setDragOverHostId(null)
      return
    }

    // 如果跨置顶/非置顶区拖拽，同步置顶状态到目标分区
    if (Boolean(draggedHost.pinned) !== Boolean(targetHost.pinned)) {
      onUpdateHost({
        ...draggedHost,
        pinned: Boolean(targetHost.pinned),
        updatedAt: Date.now()
      })
    }

    const visibleIds = filteredHosts.map((h) => h.id)
    const fromIdx = visibleIds.indexOf(draggingHostId)
    const toIdx = visibleIds.indexOf(targetHostId)

    if (fromIdx !== -1 && toIdx !== -1) {
      const nextVisible = [...visibleIds]
      const [moved] = nextVisible.splice(fromIdx, 1)
      nextVisible.splice(toIdx, 0, moved)

      // 保留当前筛选之外的主机相对顺序
      const visibleSet = new Set(nextVisible)
      const hiddenIds = hosts.filter((h) => !visibleSet.has(h.id)).map((h) => h.id)
      // 拖拽手动排序时切换为默认手动排序模式
      if (sortBy !== 'custom') {
        setSortBy('custom')
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('hostManagerSortBy', 'custom')
        }
      }
      onReorderHosts?.([...nextVisible, ...hiddenIds])
    }

    setDraggingHostId(null)
    setDragOverHostId(null)
  }

  const handleOpenCreateForm = () => {
    setEditingHost(null)
    setIsDuplicating(false)
    setFormData(EMPTY_FORM)
    setTagInput('')
    setShowPassword(false)
    setShowForm(true)
  }

  const handleEditHost = (host: HostConfig) => {
    setEditingHost(host)
    setIsDuplicating(false)
    setFormData({
      name: host.name,
      host: host.host,
      port: host.port,
      username: host.username,
      password: host.password || '',
      privateKey: host.privateKey || '',
      passphrase: host.passphrase || '',
      group: host.group || '',
      tags: [...(host.tags || [])]
    })
    setTagInput('')
    setShowPassword(false)
    setShowForm(true)
  }

  const handleDuplicateHost = (host: HostConfig) => {
    setEditingHost(null)
    setIsDuplicating(true)
    setFormData({
      name: `${host.name} (${t.hostManager.copySuffix})`,
      host: host.host,
      port: host.port,
      username: host.username,
      password: host.password || '',
      privateKey: host.privateKey || '',
      passphrase: host.passphrase || '',
      group: host.group || '',
      tags: [...(host.tags || [])]
    })
    setTagInput('')
    setShowPassword(false)
    setShowForm(true)
  }

  const handleSaveHost = () => {
    const parsedPort = parseInt(formData.port.toString(), 10)
    const validPort = !isNaN(parsedPort) && parsedPort >= 1 && parsedPort <= 65535 ? parsedPort : 22
    const pendingTag = tagInput.trim()
    const mergedTags = pendingTag && !formData.tags.includes(pendingTag)
      ? [...formData.tags, pendingTag]
      : formData.tags

    const hostData: CreateHostInput = {
      name: formData.name.trim(),
      host: formData.host.trim(),
      port: validPort,
      username: formData.username.trim(),
      password: formData.password || undefined,
      privateKey: formData.privateKey || undefined,
      passphrase: formData.privateKey ? (formData.passphrase || undefined) : undefined,
      group: formData.group.trim() || undefined,
      tags: mergedTags.map(tag => tag.trim()).filter(Boolean)
    }

    if (editingHost) {
      onUpdateHost({
        ...editingHost,
        ...hostData,
        tags: hostData.tags || [],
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
    const trimmed = tagInput.trim()
    if (!trimmed) return
    if (!formData.tags.includes(trimmed)) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, trimmed]
      }))
    }
    setTagInput('')
  }

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }))
  }

  const handleImportKeyFile = async () => {
    try {
      const api = window.electronAPI
      if (!api?.readKeyFileDialog) return
      const result = await api.readKeyFileDialog()
      if (result?.success && result.content) {
        setFormData(prev => ({ ...prev, privateKey: result.content }))
      }
    } catch (error) {
      console.error('Failed to import private key file:', error)
    }
  }

  const resetForm = () => {
    setFormData(EMPTY_FORM)
    setEditingHost(null)
    setIsDuplicating(false)
    setTagInput('')
    setShowPassword(false)
    setShowForm(false)
  }

  const modalTitle = editingHost
    ? t.hostManager.editHost
    : isDuplicating
      ? t.hostManager.duplicateHost
      : t.hostManager.addHost

  return (
    <div className="h-full flex flex-col">
      {/* 侧边栏头部 */}
      <div className="px-4 py-3 border-b" style={{ borderColor: tc.border }}>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-bold" style={{ color: tc.text }}>{t.hostManager.title}</h2>
          <div className="flex items-center space-x-1">
            <button
              className="p-1.5 rounded-md hover:opacity-80 transition-colors"
              style={{
                color: showSearch || searchQuery ? tc.accent : tc.muted,
                backgroundColor: showSearch ? `${tc.accent}18` : 'transparent'
              }}
              onClick={() => {
                setShowSearch((prev) => {
                  if (prev) setSearchQuery('')
                  return !prev
                })
              }}
              title={t.hostManager.search}
              aria-label={t.hostManager.search}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>
            <button
              className="p-1.5 rounded-md hover:opacity-80 transition-opacity"
              style={{ color: tc.muted }}
              onClick={onRefresh}
              title={t.hostManager.refresh}
              aria-label={t.hostManager.refresh}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
            <button
              className="p-1.5 rounded-md hover:opacity-80 transition-opacity"
              style={{ color: tc.muted }}
              onClick={handleOpenCreateForm}
              title={t.hostManager.addHost}
              aria-label={t.hostManager.addHost}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m-7-7h14" />
              </svg>
            </button>
          </div>
        </div>

        {/* 搜索框（按需点击搜索图标展开） */}
        {showSearch && (
          <div className="mb-2">
            <input
              type="text"
              autoFocus
              placeholder={t.hostManager.search}
              className="w-full px-3 py-1.5 border rounded-lg text-sm focus:outline-none"
              style={{
                backgroundColor: tc.inputBg,
                borderColor: tc.border,
                color: tc.text
              }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearchQuery('')
                  setShowSearch(false)
                }
              }}
            />
          </div>
        )}

        {/* 排序切换栏 */}
        <div className="flex items-center gap-1 mt-2">
          {(['custom', 'recent', 'name', 'createdAt'] as HostSortBy[]).map((field) => {
            const isActive = sortBy === field
            const arrow = isActive && field !== 'custom' ? (sortOrder === 'asc' ? ' ↑' : ' ↓') : ''
            return (
              <button
                key={field}
                type="button"
                className="px-2 py-0.5 text-[11px] rounded transition-colors"
                style={{
                  backgroundColor: isActive ? tc.accent : tc.surface,
                  color: isActive ? '#ffffff' : tc.muted
                }}
                onClick={() => handleSortClick(field)}
              >
                {t.hostManager.sortBy[field]}{arrow}
              </button>
            )
          })}
        </div>

        {/* 分组筛选 */}
        {availableGroups.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            <button
              type="button"
              className="px-2 py-0.5 text-xs rounded transition-colors"
              style={{
                backgroundColor: selectedGroup === '' ? tc.accent : tc.surface,
                color: selectedGroup === '' ? '#ffffff' : tc.text
              }}
              onClick={() => setSelectedGroup('')}
            >
              {t.hostManager.allGroups}
            </button>
            {availableGroups.map(group => (
              <button
                key={group}
                type="button"
                className="px-2 py-0.5 text-xs rounded transition-colors"
                style={{
                  backgroundColor: selectedGroup === group ? tc.accent : tc.surface,
                  color: selectedGroup === group ? '#ffffff' : tc.text
                }}
                onClick={() => setSelectedGroup(selectedGroup === group ? '' : group)}
              >
                {group}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 主机表单模态框 */}
      {showForm && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div
            className="rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto m-4 border shadow-xl"
            style={{ backgroundColor: tc.bg, borderColor: tc.border }}
          >
            <div className="p-4 border-b" style={{ borderColor: tc.border, backgroundColor: tc.header }}>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium" style={{ color: tc.text }}>
                  {modalTitle}
                </h3>
                <button
                  style={{ color: tc.muted }}
                  onClick={resetForm}
                  aria-label={t.hostManager.cancel}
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
                      min={1}
                      max={65535}
                      className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none"
                      style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                      value={formData.port}
                      onChange={(e) => setFormData(prev => ({ ...prev, port: parseInt(e.target.value, 10) || 22 }))}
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
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="w-full px-3 py-2 pr-14 border rounded-lg text-sm focus:outline-none"
                      style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                      placeholder={t.hostManager.form.passwordPlaceholder}
                      value={formData.password}
                      onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-xs px-1.5 py-0.5 rounded"
                      style={{ color: tc.muted }}
                      onClick={() => setShowPassword(prev => !prev)}
                    >
                      {showPassword ? t.hostManager.form.hidePassword : t.hostManager.form.showPassword}
                    </button>
                  </div>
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
                  <label className="block text-sm font-medium mb-1" style={{ color: tc.text }}>
                    {t.hostManager.form.tags}
                  </label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      className="flex-1 px-3 py-1.5 border rounded-lg text-sm focus:outline-none"
                      style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
                      placeholder={t.hostManager.form.tagPlaceholder}
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleAddTag()
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="px-3 py-1.5 text-xs rounded text-white disabled:opacity-50"
                      style={{ backgroundColor: tc.accent }}
                      onClick={handleAddTag}
                      disabled={!tagInput.trim()}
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
                      <span className="text-xs" style={{ color: tc.subtle }}>{t.hostManager.form.noTags}</span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-medium" style={{ color: tc.text }}>
                      {t.hostManager.form.privateKey}
                    </label>
                    <button
                      type="button"
                      className="text-xs hover:underline"
                      style={{ color: tc.accent }}
                      onClick={handleImportKeyFile}
                    >
                      {t.hostManager.form.importKeyFile}
                    </button>
                  </div>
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
                  disabled={!formData.name.trim() || !formData.host.trim() || !formData.username.trim()}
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
        {filteredHosts.map(host => {
          const isDragOver = dragOverHostId === host.id && draggingHostId !== null && draggingHostId !== host.id
          return (
          <div
            key={host.id}
            draggable
            onDragStart={(e) => {
              setDraggingHostId(host.id)
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', host.id)
            }}
            onDragOver={(e) => {
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              if (dragOverHostId !== host.id) {
                setDragOverHostId(host.id)
              }
            }}
            onDragLeave={() => {
              if (dragOverHostId === host.id) {
                setDragOverHostId(null)
              }
            }}
            onDrop={(e) => {
              e.preventDefault()
              handleDropHost(host.id)
            }}
            onDragEnd={() => {
              setDraggingHostId(null)
              setDragOverHostId(null)
            }}
            className="px-3 py-2 border-b cursor-pointer group transition-opacity"
            style={{
              borderColor: tc.border,
              backgroundColor: host.pinned ? `${tc.accent}0d` : 'transparent',
              boxShadow: isDragOver ? `inset 0 2px 0 0 ${tc.accent}` : undefined,
              opacity: draggingHostId === host.id ? 0.5 : 1
            }}
            onClick={() => onConnect(host.id)}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center min-w-0 flex-1 gap-1.5">
                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: tc.success }}></div>
                <h3 className="text-sm font-medium truncate" style={{ color: tc.text }}>{host.name}</h3>
                {host.pinned && (
                  <span
                    className="text-[10px] px-1 py-0.5 rounded shrink-0 leading-none"
                    style={{ backgroundColor: `${tc.accent}22`, color: tc.accent }}
                  >
                    {t.hostManager.pinned}
                  </span>
                )}
                {host.group && (
                  <span
                    className="px-1.5 py-0.5 text-[10px] rounded shrink-0 leading-none"
                    style={{ backgroundColor: tc.surface, color: tc.muted }}
                  >
                    {host.group}
                  </span>
                )}
              </div>
              <div
                className={`flex items-center space-x-0.5 transition-opacity shrink-0 ${
                  host.pinned
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                }`}
              >
                <button
                  className="p-1 rounded-md hover:opacity-90 transition-colors"
                  style={{
                    color: host.pinned ? tc.accent : tc.muted,
                    backgroundColor: host.pinned ? `${tc.accent}18` : 'transparent'
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleTogglePin(host)
                  }}
                  title={host.pinned ? t.hostManager.unpin : t.hostManager.pin}
                  aria-label={host.pinned ? t.hostManager.unpin : t.hostManager.pin}
                >
                  <svg className="w-3.5 h-3.5" fill={host.pinned ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 17v5m-5-9l1.5-1.5V6.5a1 1 0 011-1h5a1 1 0 011 1v5L17 13v1H7v-1z" />
                  </svg>
                </button>
                <button
                  className="p-1 rounded-md hover:opacity-90 transition-colors"
                  style={{ color: tc.muted }}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleDuplicateHost(host)
                  }}
                  title={t.hostManager.duplicate}
                  aria-label={t.hostManager.duplicate}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
                    <rect x="9" y="9" width="11" height="11" rx="2" strokeLinecap="round" strokeLinejoin="round" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                  </svg>
                </button>
                <button
                  className="p-1 rounded-md hover:opacity-90 transition-colors"
                  style={{ color: tc.muted }}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleEditHost(host)
                  }}
                  title={t.hostManager.edit}
                  aria-label={t.hostManager.edit}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 112.97 2.97L8.25 18.04 4 19.25l1.21-4.25L16.862 3.487z" />
                  </svg>
                </button>
                <button
                  className="p-1 rounded-md hover:opacity-90 transition-colors"
                  style={{ color: tc.muted }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowDeleteConfirm(host.id)
                  }}
                  title={t.hostManager.delete}
                  aria-label={t.hostManager.delete}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16m-10 4v6m4-6v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 mt-1 pl-3.5">
              <div className="flex items-center text-xs truncate min-w-0" style={{ color: tc.muted }}>
                <span className="truncate">{host.username}@</span>
                <span className="truncate">{host.host}:{host.port}</span>
              </div>
              {host.tags && host.tags.length > 0 && (
                <div className="flex items-center gap-1 shrink-0">
                  {host.tags.slice(0, 2).map(tag => (
                    <span
                      key={tag}
                      className="px-1 py-0.5 text-[10px] rounded leading-none"
                      style={{ backgroundColor: tc.surface, color: tc.muted }}
                    >
                      #{tag}
                    </span>
                  ))}
                  {host.tags.length > 2 && (
                    <span className="text-[10px]" style={{ color: tc.subtle }}>+{host.tags.length - 2}</span>
                  )}
                </div>
              )}
            </div>
          </div>
          )
        })}

        {filteredHosts.length === 0 && (
          <div className="p-8 text-center">
            <svg className="w-10 h-10 mx-auto mb-3" style={{ color: tc.subtle }} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2" />
            </svg>
            <h3 className="text-sm font-medium mb-1" style={{ color: tc.text }}>{t.hostManager.noHosts}</h3>
            <p className="text-xs" style={{ color: tc.subtle }}>
              {searchQuery || selectedGroup ? t.hostManager.noHostsSearch : t.hostManager.noHostsEmpty}
            </p>
          </div>
        )}
      </div>

      {/* 删除确认对话框 */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div
            className="rounded-lg p-6 max-w-md m-4 border shadow-xl"
            style={{ backgroundColor: tc.bg, borderColor: tc.border }}
          >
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
