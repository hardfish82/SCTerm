import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { ThemeColors } from '../../../shared/terminal-themes'
import { FileEntry, FileType, TransferProgressEvent } from '../../../shared/types'
import { useLocale } from '../LocaleContext'

interface FileManagerProps {
  connectionId: string | null
  themeColors: ThemeColors
  onClose?: () => void
  currentPath?: string
  onPathChange?: (path: string) => void
}

type SortField = 'name' | 'size' | 'modifiedTime'
type SortOrder = 'asc' | 'desc'

function joinRemotePath(basePath: string, name: string): string {
  if (!basePath || basePath === '/') {
    return `/${name}`
  }
  return `${basePath.replace(/\/+$/, '')}/${name}`
}

export const FileManager: React.FC<FileManagerProps> = ({
  connectionId,
  themeColors: tc,
  currentPath: externalCurrentPath
}) => {
  const { t } = useLocale()
  const [currentPath, setCurrentPath] = useState<string>('/')
  const [files, setFiles] = useState<FileEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set())
  const [showNewFolderDialog, setShowNewFolderDialog] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [renameTarget, setRenameTarget] = useState<FileEntry | null>(null)
  const [renameNewName, setRenameNewName] = useState('')
  const [pendingUpload, setPendingUpload] = useState<{
    localPath: string
    fileName: string
    fileSize: number
  } | null>(null)
  const [transferProgress, setTransferProgress] = useState<TransferProgressEvent | null>(null)
  const [showHiddenFiles, setShowHiddenFiles] = useState(false)
  const [sortField, setSortField] = useState<SortField>('name')
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc')

  const isConnected = !!connectionId
  const requestIdRef = useRef(0)
  const currentPathRef = useRef(currentPath)
  const lastSyncedExternalPathRef = useRef<string | null>(null)
  const lastConnectionIdRef = useRef<string | null>(null)

  // 订阅传输进度事件
  useEffect(() => {
    if (!connectionId || !window.electronAPI?.onTransferProgress) return
    const unsubscribe = window.electronAPI.onTransferProgress((event) => {
      if (event.connectionId !== connectionId) return
      setTransferProgress(event)
      if (event.progress >= 100) {
        setTimeout(() => {
          setTransferProgress((prev) => (prev && prev.fileName === event.fileName ? null : prev))
        }, 800)
      }
    })
    return () => {
      unsubscribe()
    }
  }, [connectionId])

  const getFileIcon = (fileType: FileType) => {
    switch (fileType) {
      case 'directory':
        return (
          <svg className="w-5 h-5 text-yellow-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M2 6a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1H2V6z" clipRule="evenodd" />
            <path d="M2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
          </svg>
        )
      case 'symlink':
        return (
          <svg className="w-5 h-5 text-blue-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M12.586 4.586a2 2 0 112.828 2.828l-3 3a2 2 0 01-2.828 0 1 1 0 00-1.414 1.414 4 4 0 005.656 0l3-3a4 4 0 00-5.656-5.656l-1.5 1.5a1 1 0 101.414 1.414l1.5-1.5zm-5 5a2 2 0 012.828 0 1 1 0 101.414-1.414 4 4 0 00-5.656 0l-3 3a4 4 0 105.656 5.656l1.5-1.5a1 1 0 10-1.414-1.414l-1.5 1.5a2 2 0 11-2.828-2.828l3-3z" clipRule="evenodd" />
          </svg>
        )
      default:
        return (
          <svg className="w-5 h-5 text-gray-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
          </svg>
        )
    }
  }

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes <= 0) return '0 B'
    const units = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
  }

  const formatDate = (timestamp: number): string => {
    if (!timestamp) return '-'
    const date = new Date(timestamp)
    return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`
  }

  const checkSFTP = useCallback(async () => {
    if (!connectionId) return false
    try {
      return await window.electronAPI.hasSFTP(connectionId)
    } catch (err) {
      console.error('Error checking SFTP support:', err)
      return false
    }
  }, [connectionId])

  const loadDirectory = useCallback(
    async (path: string = '.', showSFTPError: boolean = false) => {
      if (!connectionId) return

      const reqId = ++requestIdRef.current
      setLoading(true)

      try {
        const hasSFTP = await checkSFTP()
        if (reqId !== requestIdRef.current) return

        if (!hasSFTP) {
          if (showSFTPError) {
            setError(t.fileManager.errors.sftpNotSupported)
          }
          setFiles([])
          return
        }

        const result = await window.electronAPI.listDirectory({
          connectionId,
          path: path || '.'
        })

        if (reqId !== requestIdRef.current) return

        if (result.success) {
          setFiles(result.files)
          setCurrentPath(result.path)
          currentPathRef.current = result.path
          setSelectedFiles(new Set())
          setError(null)
        } else {
          setError(`${t.fileManager.errors.loadFail}: ${result.error || ''}`)
        }
      } catch (err) {
        if (reqId !== requestIdRef.current) return
        console.error('Error loading directory:', err)
        setError(t.fileManager.errors.loadFail)
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false)
        }
      }
    },
    [connectionId, checkSFTP, t]
  )

  useEffect(() => {
    if (!connectionId) return

    const hasConnectionChanged = lastConnectionIdRef.current !== connectionId
    if (hasConnectionChanged) {
      lastConnectionIdRef.current = connectionId
      lastSyncedExternalPathRef.current = null
    }

    const isInitialMount = lastSyncedExternalPathRef.current === null
    const hasExternalPathChanged =
      externalCurrentPath !== undefined && externalCurrentPath !== lastSyncedExternalPathRef.current

    if (isInitialMount || hasExternalPathChanged) {
      const targetPath = externalCurrentPath || '.'
      lastSyncedExternalPathRef.current = externalCurrentPath ?? '.'
      loadDirectory(targetPath, false)
    }
  }, [connectionId, externalCurrentPath, loadDirectory])

  const handleFileSelect = (fileName: string) => {
    setSelectedFiles((prev) => {
      const next = new Set(prev)
      if (next.has(fileName)) {
        next.delete(fileName)
      } else {
        next.add(fileName)
      }
      return next
    })
  }

  const navigateToDirectory = useCallback(
    (fileName: string, isDirectory: boolean) => {
      if (!isDirectory) return
      const newPath = joinRemotePath(currentPathRef.current, fileName)
      loadDirectory(newPath, true)
    },
    [loadDirectory]
  )

  const navigateUp = () => {
    const cur = currentPathRef.current
    if (cur === '/' || cur === '') return
    const parts = cur.split('/').filter(Boolean)
    parts.pop()
    const newPath = parts.length === 0 ? '/' : `/${parts.join('/')}`
    loadDirectory(newPath, true)
  }

  const refreshDirectory = () => {
    loadDirectory(currentPathRef.current, true)
  }

  const handleFileUploadClick = async () => {
    if (!connectionId) return

    try {
      const dialogResult = await window.electronAPI.openFileDialog()
      if (!dialogResult.success) {
        if (dialogResult.error !== 'User canceled') {
          setError(`${t.fileManager.errors.uploadFail}: ${dialogResult.error}`)
        }
        return
      }

      setPendingUpload({
        localPath: dialogResult.filePath,
        fileName: dialogResult.fileName || dialogResult.filePath.split(/[/\\]/).pop() || 'unknown',
        fileSize: dialogResult.fileSize || 0
      })
    } catch (err) {
      console.error('File selection error:', err)
      setError(t.fileManager.errors.uploadFail)
    }
  }

  const confirmUpload = async () => {
    if (!pendingUpload || !connectionId) return

    const uploadTarget = pendingUpload
    // 立即关闭确认弹窗，不阻塞界面交互，传输状态由顶部进度条展示
    setPendingUpload(null)
    setTransferProgress({
      connectionId,
      fileName: uploadTarget.fileName,
      progress: 0,
      transferred: 0,
      total: uploadTarget.fileSize,
      type: 'upload'
    })

    try {
      const remotePath = joinRemotePath(currentPathRef.current, uploadTarget.fileName)
      const result = await window.electronAPI.uploadFile({
        connectionId,
        localPath: uploadTarget.localPath,
        remotePath
      })

      if (result.success) {
        setError(null)
        setTransferProgress(null)
        refreshDirectory()
      } else {
        setTransferProgress(null)
        setError(`${t.fileManager.errors.uploadFail}: ${result.error}`)
      }
    } catch (err) {
      console.error('Upload error:', err)
      setTransferProgress(null)
      setError(t.fileManager.errors.uploadFail)
    }
  }

  const handleDownload = async () => {
    if (!connectionId || selectedFiles.size === 0) return

    try {
      for (const fileName of selectedFiles) {
        const file = files.find((f) => f.name === fileName)
        if (!file) continue

        if (file.type === 'directory') {
          setError(`${t.fileManager.errors.cannotDownloadDir}: ${fileName}`)
          continue
        }

        const remotePath = joinRemotePath(currentPathRef.current, fileName)
        const dialogResult = await window.electronAPI.saveFileDialog(fileName)

        if (!dialogResult.success) {
          if (dialogResult.error !== 'User canceled') {
            setError(`${t.fileManager.errors.downloadFail}: ${dialogResult.error}`)
          }
          break
        }

        setTransferProgress({
          connectionId,
          fileName,
          progress: 0,
          transferred: 0,
          total: file.size || 0,
          type: 'download'
        })

        const result = await window.electronAPI.downloadFile({
          connectionId,
          remotePath,
          localPath: dialogResult.filePath
        })

        if (!result.success) {
          setError(`${t.fileManager.errors.downloadFail} (${fileName}): ${result.error}`)
          break
        }
      }
    } catch (err) {
      console.error('Download error:', err)
      setError(t.fileManager.errors.downloadFail)
    } finally {
      setTransferProgress(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!connectionId || selectedFiles.size === 0) return

    setShowDeleteConfirm(false)
    setLoading(true)
    try {
      for (const fileName of selectedFiles) {
        const file = files.find((f) => f.name === fileName)
        if (!file) continue

        const fullPath = joinRemotePath(currentPathRef.current, fileName)
        const result =
          file.type === 'directory'
            ? await window.electronAPI.removeDirectory({ connectionId, path: fullPath })
            : await window.electronAPI.deleteFile({ connectionId, path: fullPath })

        if (!result.success) {
          setError(`${t.fileManager.errors.deleteFail} (${fileName}): ${result.error}`)
          break
        }
      }

      setSelectedFiles(new Set())
      refreshDirectory()
    } catch (err) {
      console.error('Delete error:', err)
      setError(t.fileManager.errors.deleteFail)
    } finally {
      setLoading(false)
    }
  }

  const handleOpenRename = () => {
    if (selectedFiles.size !== 1) return
    const [fileName] = Array.from(selectedFiles)
    const target = files.find((f) => f.name === fileName)
    if (!target) return
    setRenameTarget(target)
    setRenameNewName(target.name)
  }

  const handleConfirmRename = async () => {
    if (!connectionId || !renameTarget) return
    const trimmed = renameNewName.trim()
    if (!trimmed || trimmed === renameTarget.name) {
      setRenameTarget(null)
      return
    }

    setLoading(true)
    try {
      const oldPath = joinRemotePath(currentPathRef.current, renameTarget.name)
      const newPath = joinRemotePath(currentPathRef.current, trimmed)
      const result = await window.electronAPI.renameFile({
        connectionId,
        oldPath,
        newPath
      })

      if (result.success) {
        setRenameTarget(null)
        setRenameNewName('')
        setSelectedFiles(new Set())
        refreshDirectory()
      } else {
        setError(`${t.fileManager.errors.renameFail}: ${result.error}`)
      }
    } catch (err) {
      console.error('Rename error:', err)
      setError(t.fileManager.errors.renameFail)
    } finally {
      setLoading(false)
    }
  }

  const handleNewFolder = async () => {
    if (!connectionId || !newFolderName.trim()) return

    setLoading(true)
    try {
      const fullPath = joinRemotePath(currentPathRef.current, newFolderName.trim())
      const result = await window.electronAPI.createDirectory({
        connectionId,
        path: fullPath
      })

      if (result.success) {
        setNewFolderName('')
        setShowNewFolderDialog(false)
        refreshDirectory()
      } else {
        setError(`${t.fileManager.errors.folderCreateFail}: ${result.error}`)
      }
    } catch (err) {
      console.error('Create folder error:', err)
      setError(t.fileManager.errors.folderCreateFail)
    } finally {
      setLoading(false)
    }
  }

  const handleToggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortOrder('asc')
    }
  }

  const renderBreadcrumbs = () => {
    const parts = currentPath === '/' ? [] : currentPath.split('/').filter(Boolean)

    const navigateTo = (index: number) => {
      if (index === -1) {
        loadDirectory('/', true)
      } else {
        loadDirectory(`/${parts.slice(0, index + 1).join('/')}`, true)
      }
    }

    return (
      <nav className="flex items-center space-x-1 text-sm overflow-x-auto">
        <button
          onClick={() => navigateTo(-1)}
          className="p-1 rounded hover:opacity-80 shrink-0"
          style={{ color: tc.text }}
          title={t.fileManager.rootDir}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
        </button>
        {parts.map((part, index) => (
          <React.Fragment key={`${part}-${index}`}>
            <span style={{ color: tc.muted }}>/</span>
            <button
              onClick={() => navigateTo(index)}
              className="px-1.5 py-0.5 rounded hover:opacity-80 whitespace-nowrap"
              style={{ color: tc.text }}
            >
              {part}
            </button>
          </React.Fragment>
        ))}
      </nav>
    )
  }

  const filteredFiles = useMemo(() => {
    const visible = files.filter((file) => (showHiddenFiles ? true : !file.name.startsWith('.')))
    return [...visible].sort((a, b) => {
      // 目录始终排在前面
      if (a.type === 'directory' && b.type !== 'directory') return -1
      if (a.type !== 'directory' && b.type === 'directory') return 1

      let cmp = 0
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name)
      } else if (sortField === 'size') {
        cmp = a.size - b.size
      } else if (sortField === 'modifiedTime') {
        cmp = a.modifiedTime - b.modifiedTime
      }
      return sortOrder === 'asc' ? cmp : -cmp
    })
  }, [files, showHiddenFiles, sortField, sortOrder])

  const sortIndicator = (field: SortField) => {
    if (sortField !== field) return ''
    return sortOrder === 'asc' ? ' ▲' : ' ▼'
  }

  if (!isConnected) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <svg className="w-12 h-12 mx-auto" style={{ color: tc.subtle }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="mt-2" style={{ color: tc.muted }}>{t.fileManager.notConnected}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* 工具栏 */}
      <div className="flex items-center justify-between p-3 border-b gap-2" style={{ borderColor: tc.border }}>
        <div className="flex-1 min-w-0">
          {renderBreadcrumbs()}
        </div>
        <div className="flex items-center space-x-1 shrink-0">
          <button
            onClick={navigateUp}
            className="p-2 rounded hover:opacity-80 disabled:opacity-40"
            style={{ backgroundColor: tc.surface, color: tc.text }}
            disabled={currentPath === '/' || currentPath === ''}
            title={t.fileManager.parentDir}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <button
            onClick={refreshDirectory}
            className="p-2 rounded hover:opacity-80"
            style={{ backgroundColor: tc.surface, color: tc.text }}
            title={t.fileManager.refresh}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          <button
            onClick={handleFileUploadClick}
            className="p-2 text-white rounded hover:opacity-90"
            style={{ backgroundColor: tc.accent }}
            title={t.fileManager.uploadFile}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          </button>
          <button
            onClick={handleDownload}
            className="p-2 text-white rounded hover:opacity-90 disabled:opacity-40"
            style={{ backgroundColor: tc.success }}
            disabled={selectedFiles.size === 0}
            title={t.fileManager.downloadFile}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </button>
          <button
            onClick={() => setShowNewFolderDialog(true)}
            className="p-2 text-white rounded hover:opacity-90"
            style={{ backgroundColor: tc.warning }}
            title={t.fileManager.newFolder}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </button>
          <button
            onClick={handleOpenRename}
            className="p-2 rounded hover:opacity-90 disabled:opacity-40"
            style={{ backgroundColor: tc.surface, color: tc.text }}
            disabled={selectedFiles.size !== 1}
            title={t.fileManager.rename}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="p-2 text-white rounded hover:opacity-90 disabled:opacity-40"
            style={{ backgroundColor: tc.danger }}
            disabled={selectedFiles.size === 0}
            title={t.fileManager.delete}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
          <button
            onClick={() => setShowHiddenFiles(!showHiddenFiles)}
            className="p-2 text-white rounded hover:opacity-90"
            style={{ backgroundColor: showHiddenFiles ? 'rgba(147,51,234,0.85)' : tc.muted }}
            title={showHiddenFiles ? t.fileManager.hideHidden : t.fileManager.showHidden}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {showHiddenFiles ? (
                <>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </>
              ) : (
                <>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} strokeDasharray="3,3" d="M6 6L18 18" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* 传输进度条 */}
      {transferProgress && (
        <div className="px-3 py-2 border-b text-xs" style={{ borderColor: tc.border, backgroundColor: tc.surface }}>
          <div className="flex items-center justify-between mb-1">
            <span className="truncate" style={{ color: tc.text }}>
              {transferProgress.type === 'upload' ? t.fileManager.uploading : t.fileManager.downloading}: {transferProgress.fileName}
            </span>
            <span className="ml-2 shrink-0" style={{ color: tc.muted }}>
              {Math.min(100, Math.round(transferProgress.progress))}% ({formatFileSize(transferProgress.transferred)} / {formatFileSize(transferProgress.total)})
            </span>
          </div>
          <div className="w-full h-1.5 rounded overflow-hidden" style={{ backgroundColor: tc.border }}>
            <div
              className="h-full transition-all"
              style={{
                width: `${Math.min(100, Math.max(0, transferProgress.progress))}%`,
                backgroundColor: tc.accent
              }}
            />
          </div>
        </div>
      )}

      {/* 错误显示 */}
      {error && (
        <div className="p-3 border-b flex items-center justify-between gap-2 text-sm" style={{ backgroundColor: `${tc.danger}18`, color: tc.danger, borderColor: `${tc.danger}40` }}>
          <div className="flex items-center min-w-0">
            <svg className="w-4 h-4 mr-2 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <span className="truncate">{error}</span>
          </div>
          <button
            className="text-xs px-1 hover:opacity-80 shrink-0"
            onClick={() => setError(null)}
          >
            ✕
          </button>
        </div>
      )}

      {/* 文件列表 */}
      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 mx-auto" style={{ borderColor: tc.accent }}></div>
              <p className="mt-2" style={{ color: tc.muted }}>{t.fileManager.loading}</p>
            </div>
          </div>
        ) : filteredFiles.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <svg className="w-12 h-12 mx-auto" style={{ color: tc.subtle }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="mt-2" style={{ color: tc.muted }}>
                {files.length === 0 ? t.fileManager.empty : t.fileManager.noVisibleFiles}
              </p>
              {!showHiddenFiles && files.length > 0 && (
                <p className="text-sm mt-1" style={{ color: tc.subtle }}>
                  {files.length - filteredFiles.length} {t.fileManager.hiddenFiles}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-full text-sm">
              <thead style={{ backgroundColor: tc.surface }}>
                <tr>
                  <th className="w-8 px-2 py-2 text-left" style={{ color: tc.text }}></th>
                  <th
                    className="px-2 py-2 text-left min-w-40 cursor-pointer select-none"
                    style={{ color: tc.text }}
                    onClick={() => handleToggleSort('name')}
                  >
                    {t.fileManager.table.name}{sortIndicator('name')}
                  </th>
                  <th
                    className="px-2 py-2 text-left whitespace-nowrap min-w-20 cursor-pointer select-none"
                    style={{ color: tc.text }}
                    onClick={() => handleToggleSort('size')}
                  >
                    {t.fileManager.table.size}{sortIndicator('size')}
                  </th>
                  <th
                    className="px-2 py-2 text-left whitespace-nowrap min-w-32 cursor-pointer select-none"
                    style={{ color: tc.text }}
                    onClick={() => handleToggleSort('modifiedTime')}
                  >
                    {t.fileManager.table.modified}{sortIndicator('modifiedTime')}
                  </th>
                  <th className="px-2 py-2 text-left whitespace-nowrap min-w-24" style={{ color: tc.text }}>
                    {t.fileManager.table.permissions}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredFiles.map((file) => (
                  <tr
                    key={file.name}
                    className="border-t cursor-pointer"
                    style={{
                      borderColor: tc.border,
                      backgroundColor: selectedFiles.has(file.name) ? `${tc.accent}18` : 'transparent'
                    }}
                    onClick={() => handleFileSelect(file.name)}
                    onDoubleClick={() => navigateToDirectory(file.name, file.type === 'directory')}
                  >
                    <td className="px-2 py-2">
                      <input
                        type="checkbox"
                        checked={selectedFiles.has(file.name)}
                        onChange={() => handleFileSelect(file.name)}
                        onClick={(e) => e.stopPropagation()}
                        className="accent-blue-500"
                      />
                    </td>
                    <td className="px-2 py-2 min-w-40 max-w-xs">
                      <div className="flex items-center min-w-0" title={file.name}>
                        {getFileIcon(file.type)}
                        <div className="ml-2 min-w-0 flex-1">
                          <span className="truncate block" style={{ color: tc.text }}>
                            {file.name}
                          </span>
                        </div>
                        {file.type === 'directory' && <span className="ml-1 shrink-0" style={{ color: tc.subtle }}>/</span>}
                      </div>
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap min-w-20" style={{ color: tc.text }}>
                      {file.type === 'directory' ? '-' : formatFileSize(file.size)}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap min-w-32" style={{ color: tc.text }}>
                      {formatDate(file.modifiedTime)}
                    </td>
                    <td className="px-2 py-2 font-mono whitespace-nowrap min-w-24" style={{ color: tc.text }}>
                      {file.permissions}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 状态栏 */}
      <div className="p-3 border-t text-xs" style={{ borderColor: tc.border, color: tc.muted }}>
        {filteredFiles.length} {t.fileManager.status.items}
        {!showHiddenFiles && files.length > filteredFiles.length && (
          <span className="ml-1" style={{ color: tc.subtle }}>
            （{t.fileManager.status.total} {files.length} {t.fileManager.status.items}，{files.length - filteredFiles.length} {t.fileManager.status.hidden}）
          </span>
        )}
        ，{t.fileManager.status.selected} {selectedFiles.size} {t.fileManager.status.items}
      </div>

      {/* 新建文件夹对话框 */}
      {showNewFolderDialog && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div className="p-6 rounded-lg shadow-xl border w-full max-w-sm m-4" style={{ backgroundColor: tc.bg, borderColor: tc.border }}>
            <h3 className="text-lg font-medium mb-4" style={{ color: tc.text }}>{t.fileManager.newFolder}</h3>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newFolderName.trim()) {
                  handleNewFolder()
                }
              }}
              placeholder={t.fileManager.newFolderPlaceholder}
              className="w-full px-3 py-2 border rounded-lg mb-4 text-sm focus:outline-none"
              style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
              autoFocus
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => {
                  setShowNewFolderDialog(false)
                  setNewFolderName('')
                }}
                className="px-4 py-2 text-sm rounded"
                style={{ backgroundColor: tc.surface, color: tc.text }}
              >
                {t.fileManager.cancel}
              </button>
              <button
                onClick={handleNewFolder}
                className="px-4 py-2 text-sm rounded text-white disabled:opacity-50"
                style={{ backgroundColor: tc.accent }}
                disabled={!newFolderName.trim()}
              >
                {t.fileManager.create}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 重命名对话框 */}
      {renameTarget && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div className="p-6 rounded-lg shadow-xl border w-full max-w-sm m-4" style={{ backgroundColor: tc.bg, borderColor: tc.border }}>
            <h3 className="text-lg font-medium mb-4" style={{ color: tc.text }}>{t.fileManager.renameTitle}</h3>
            <input
              type="text"
              value={renameNewName}
              onChange={(e) => setRenameNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && renameNewName.trim()) {
                  handleConfirmRename()
                }
              }}
              placeholder={t.fileManager.renamePlaceholder}
              className="w-full px-3 py-2 border rounded-lg mb-4 text-sm focus:outline-none"
              style={{ backgroundColor: tc.inputBg, borderColor: tc.border, color: tc.text }}
              autoFocus
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => {
                  setRenameTarget(null)
                  setRenameNewName('')
                }}
                className="px-4 py-2 text-sm rounded"
                style={{ backgroundColor: tc.surface, color: tc.text }}
              >
                {t.fileManager.cancel}
              </button>
              <button
                onClick={handleConfirmRename}
                className="px-4 py-2 text-sm rounded text-white disabled:opacity-50"
                style={{ backgroundColor: tc.accent }}
                disabled={!renameNewName.trim()}
              >
                {t.fileManager.confirm}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 删除确认对话框 */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div className="p-6 rounded-lg shadow-xl border w-full max-w-sm m-4" style={{ backgroundColor: tc.bg, borderColor: tc.border }}>
            <h3 className="text-lg font-medium mb-3" style={{ color: tc.text }}>{t.fileManager.confirmDelete}</h3>
            <p className="text-sm mb-5" style={{ color: tc.muted }}>
              {t.fileManager.confirmDeleteMsg} ({selectedFiles.size} {t.fileManager.status.items})
            </p>
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 text-sm rounded"
                style={{ backgroundColor: tc.surface, color: tc.text }}
              >
                {t.fileManager.cancel}
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm rounded text-white"
                style={{ backgroundColor: tc.danger }}
              >
                {t.fileManager.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 文件上传确认对话框 */}
      {pendingUpload && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div className="p-6 rounded-lg shadow-xl border w-full max-w-sm m-4" style={{ backgroundColor: tc.bg, borderColor: tc.border }}>
            <h3 className="text-lg font-medium mb-4" style={{ color: tc.text }}>{t.fileManager.uploadFile}</h3>
            <div className="mb-4 text-sm space-y-1">
              <p className="truncate" style={{ color: tc.text }}>
                {t.fileManager.fileLabel}: {pendingUpload.fileName}
              </p>
              <p style={{ color: tc.muted }}>
                {t.fileManager.sizeLabel}: {formatFileSize(pendingUpload.fileSize)}
              </p>
            </div>
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setPendingUpload(null)}
                className="px-4 py-2 text-sm rounded"
                style={{ backgroundColor: tc.surface, color: tc.text }}
              >
                {t.fileManager.cancel}
              </button>
              <button
                onClick={confirmUpload}
                className="px-4 py-2 text-sm rounded text-white"
                style={{ backgroundColor: tc.accent }}
              >
                {t.fileManager.upload}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
