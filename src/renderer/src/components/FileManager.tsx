import React, { useState, useEffect, useRef, useCallback } from 'react'
import { ThemeColors } from '../../../shared/terminal-themes'
import { useLocale } from '../LocaleContext'

// 定义类型
type FileType = 'file' | 'directory' | 'symlink'

interface FileEntry {
  name: string
  type: FileType
  size: number
  modifiedTime: number
  permissions: string
}

// 简化处理：使用类型断言避免复杂的全局类型定义
const getElectronAPI = () => {
  return (window as any).electronAPI
}

interface FileManagerProps {
  connectionId: string | null
  themeColors: ThemeColors
  onClose?: () => void
  currentPath?: string
  onPathChange?: (path: string) => void
}

export const FileManager: React.FC<FileManagerProps> = ({ 
  connectionId,
  themeColors: tc,
  onClose, 
  currentPath: externalCurrentPath,
  onPathChange 
}) => {
  const { t } = useLocale()
  const [currentPath, setCurrentPath] = useState<string>('/')
  const [files, setFiles] = useState<FileEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set())
  const [showNewFolderDialog, setShowNewFolderDialog] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [showUploadDialog, setShowUploadDialog] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [showHiddenFiles, setShowHiddenFiles] = useState(false)

  const isConnected = !!connectionId
  const isLoadingRef = useRef(false)
  const lastLoadPathRef = useRef<string | null>(null) // 记录最近一次加载的路径
  const currentPathRef = useRef(currentPath) // 同步currentPath到ref
  const ignoreExternalPathChangeRef = useRef(false) // 标记是否忽略外部路径变化
  const lastSyncedExternalPathRef = useRef<string | null>(null);

  const lastExternalPathRef = useRef<string | null>(null)

  // 获取文件图标
  const getFileIcon = (fileType: FileType) => {
    switch (fileType) {
      case 'directory':
        return (
          <svg className="w-6 h-6 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M2 6a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1H2V6z" clipRule="evenodd" />
            <path d="M2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
          </svg>
        )
      case 'symlink':
        return (
          <svg className="w-6 h-6 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M12.586 4.586a2 2 0 112.828 2.828l-3 3a2 2 0 01-2.828 0 1 1 0 00-1.414 1.414 4 4 0 005.656 0l3-3a4 4 0 00-5.656-5.656l-1.5 1.5a1 1 0 101.414 1.414l1.5-1.5zm-5 5a2 2 0 012.828 0 1 1 0 101.414-1.414 4 4 0 00-5.656 0l-3 3a4 4 0 105.656 5.656l1.5-1.5a1 1 0 10-1.414-1.414l-1.5 1.5a2 2 0 11-2.828-2.828l3-3z" clipRule="evenodd" />
          </svg>
        )
      default:
        return (
          <svg className="w-6 h-6 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
          </svg>
        )
    }
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B'
    const units = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`
  }

  // 格式化日期
  const formatDate = (timestamp: number): string => {
    if (!timestamp) return '-'
    const date = new Date(timestamp)
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString()
  }

  // 检查是否支持SFTP
  const checkSFTP = async () => {
    if (!connectionId) return false
    try {
      const electronAPI = getElectronAPI()
      const hasSFTP = await electronAPI.hasSFTP(connectionId)
      if (!hasSFTP) {
        // 不再显示错误消息，因为这是正常的检查过程
        console.log(`Connection ${connectionId} does not support SFTP or is not connected`)
      }
      return hasSFTP
    } catch (err) {
      console.error('Error checking SFTP support:', err)
      return false
    }
  }

  // 检查SFTP支持并设置错误状态
  const checkSFTPAndSetError = async (): Promise<boolean> => {
    if (!connectionId) return false
    const hasSFTP = await checkSFTP()
    if (!hasSFTP) {
      setError('当前连接不支持SFTP文件传输。请确保SSH连接已成功建立，并且远程服务器支持SFTP。')
      setFiles([]) // 清空文件列表
    } else {
      setError(null) // 清除任何现有错误
    }
    return hasSFTP
  }

  // 加载目录
  const loadDirectory = useCallback(async (path: string = '/', showSFTPError: boolean = false) => {
    if (!connectionId || isLoadingRef.current) return;

    isLoadingRef.current = true;
    setLoading(true);

    try {
      const electronAPI = getElectronAPI();
      const hasSFTP = await checkSFTP();
      
      if (!hasSFTP) {
        if (showSFTPError) setError('当前连接不支持SFTP...');
        setFiles([]);
        return;
      }

      const result = await electronAPI.listDirectory({ 
        connectionId, 
        path: path === '/' ? undefined : path 
      });

      if (result.success) {
        setFiles(result.files);
        setCurrentPath(result.path);
        currentPathRef.current = result.path; // 极其重要：同步 Ref
        lastLoadPathRef.current = result.path; // 记录已加载路径
        setError(null);
      }
      // ... 错误处理
    } finally {
      isLoadingRef.current = false;
      setLoading(false);
    }
  }, [connectionId]); // 仅依赖 connectionId

  // 不再监听外部路径变化，只在初始化时读取终端路径
  // 文件管理器打开时会读取当前终端路径，但之后不再跟随终端路径变化

  // 初始化时加载目录（不显示SFTP错误）
  useEffect(() => {
    if (!connectionId) return;

    // 场景 A：组件刚加载（侧边栏重新打开）
    // 场景 B：用户在终端敲了 `cd`，externalCurrentPath 发生了变化
    const isInitialMount = lastSyncedExternalPathRef.current === null;
    const hasExternalPathChanged = externalCurrentPath !== lastSyncedExternalPathRef.current;

    if (isInitialMount || hasExternalPathChanged) {
      const targetPath = externalCurrentPath || '/';
      
      console.log('[FileManager] 同步终端路径:', targetPath);
      
      // 更新同步记录
      lastSyncedExternalPathRef.current = externalCurrentPath;
      
      // 执行跳转加载
      loadDirectory(targetPath, false);
    }
  }, [connectionId, externalCurrentPath, loadDirectory]);

  // 处理文件选择
  const handleFileSelect = (fileName: string) => {
    const newSelected = new Set(selectedFiles)
    if (newSelected.has(fileName)) {
      newSelected.delete(fileName)
    } else {
      newSelected.add(fileName)
    }
    setSelectedFiles(newSelected)
  }

  // 导航到子目录
  const navigateToDirectory = useCallback((fileName: string, isDirectory: boolean) => {
    if (!isDirectory) return
    
    const currentPath = currentPathRef.current
    const newPath = currentPath === '/' ? `/${fileName}` : `${currentPath}/${fileName}`
    console.log('[FileManager] navigateToDirectory called:', { 
      fileName, 
      currentPath, 
      newPath,
      stack: new Error().stack // 添加调用堆栈
    })
    loadDirectory(newPath, true) // 导航时也显示SFTP错误
  }, [loadDirectory])

  // 返回上一级目录
  const navigateUp = () => {
    const currentPath = currentPathRef.current
    if (currentPath === '/' || currentPath === '') return
    
    const parts = currentPath.split('/')
    parts.pop()
    const newPath = parts.length === 0 ? '/' : parts.join('/')
    loadDirectory(newPath, true) // 导航时也显示SFTP错误
  }

  // 刷新当前目录（显示SFTP错误）
  const refreshDirectory = () => {
    loadDirectory(currentPathRef.current, true) // 刷新时显示SFTP错误
  }

  // 处理文件{t.fileManager.upload}
  const handleFileUploadClick = async () => {
    if (!connectionId) return

    try {
      // 直接使用Electron文件对话框选择文件
      const electronAPI = getElectronAPI()
      const dialogResult = await electronAPI.openFileDialog()
      
      if (!dialogResult.success) {
        if (dialogResult.error !== 'User canceled') {
          setError(`选择文件失败: ${dialogResult.error}`)
        }
        return
      }
      
      const localPath = dialogResult.filePath
      const fileName = localPath.split('/').pop() || 'unknown'
      
      // 显示{t.fileManager.upload}确认对话框
      setUploadFile(new File([], fileName))
      setShowUploadDialog(true)
      
      // 保存本地文件路径用于后续{t.fileManager.upload}
      // 这里我们使用ref来存储，因为File对象不能存储路径
      const uploadInfo = {
        localPath,
        fileName
      };
      (window as any)._lastUploadInfo = uploadInfo
      
    } catch (err) {
      console.error('File selection error:', err)
      setError('选择文件失败')
    }
  }

  const confirmUpload = async () => {
    const uploadInfo = (window as any)._lastUploadInfo
    if (!uploadInfo || !connectionId) return

    setLoading(true)
    try {
      const { localPath, fileName } = uploadInfo
      const remotePath = `${currentPathRef.current}/${fileName}`
      
      // 执行{t.fileManager.upload}
      const electronAPI = getElectronAPI()
      const result = await electronAPI.uploadFile({ 
        connectionId, 
        localPath, 
        remotePath 
      })
      
      if (result.success) {
        setError(null)
        refreshDirectory()
      } else {
        setError(`{t.fileManager.upload}失败: ${result.error}`)
      }
      
    } catch (err) {
      console.error('Upload error:', err)
      setError('{t.fileManager.upload}文件失败')
    } finally {
      setLoading(false)
      setShowUploadDialog(false)
      setUploadFile(null)
      delete (window as any)._lastUploadInfo
    }
  }

  // 处理文件{t.fileManager.download}
  const handleDownload = async () => {
    if (!connectionId || selectedFiles.size === 0) return

    setLoading(true)
    try {
      const electronAPI = getElectronAPI()
      
      for (const fileName of selectedFiles) {
        const file = files.find(f => f.name === fileName)
        if (!file) continue

        // 如果是目录，不能直接{t.fileManager.download}
        if (file.type === 'directory') {
          setError(`无法{t.fileManager.download}目录: ${fileName}`)
          continue
        }

        // 获取远程文件路径
        const remotePath = currentPathRef.current === '/' ? `/${fileName}` : `${currentPathRef.current}/${fileName}`
        
        // 打开保存对话框
        const dialogResult = await electronAPI.saveFileDialog(fileName)
        
        if (!dialogResult.success) {
          if (dialogResult.error !== 'User canceled') {
            setError(`选择保存位置失败: ${dialogResult.error}`)
          }
          break
        }
        
        const localPath = dialogResult.filePath
        
        // 执行{t.fileManager.download}
        const result = await electronAPI.downloadFile({ 
          connectionId, 
          remotePath, 
          localPath 
        })
        
        if (!result.success) {
          setError(`{t.fileManager.download}文件 ${fileName} 失败: ${result.error}`)
          break
        }
      }
      
      setError(null)
    } catch (err) {
      console.error('Download error:', err)
      setError('{t.fileManager.download}文件失败')
    } finally {
      setLoading(false)
    }
  }

  // 处理文件删除
  const handleDelete = async () => {
    if (!connectionId || selectedFiles.size === 0) return

    if (!confirm(`确定要删除选中的 ${selectedFiles.size} 个文件吗？`)) return

    setLoading(true)
    try {
      const electronAPI = getElectronAPI()
      for (const fileName of selectedFiles) {
        const file = files.find(f => f.name === fileName)
        if (!file) continue

        const fullPath = currentPathRef.current === '/' ? `/${fileName}` : `${currentPathRef.current}/${fileName}`
        const result = await electronAPI.deleteFile({ 
          connectionId, 
          path: fullPath 
        })

        if (!result.success) {
          setError(`删除文件 ${fileName} 失败: ${result.error}`)
          break
        }
      }

      // 删除成功后刷新目录
      refreshDirectory()
      setSelectedFiles(new Set())
    } catch (err) {
      setError('删除文件失败')
    } finally {
      setLoading(false)
    }
  }

  // 处理{t.fileManager.newFolder}
  const handleNewFolder = async () => {
    if (!connectionId || !newFolderName.trim()) return

    setLoading(true)
    try {
      const electronAPI = getElectronAPI()
      const fullPath = currentPathRef.current === '/' ? `/${newFolderName}` : `${currentPathRef.current}/${newFolderName}`
      const result = await electronAPI.createDirectory({ 
        connectionId, 
        path: fullPath 
      })

      if (result.success) {
        refreshDirectory()
        setNewFolderName('')
        setShowNewFolderDialog(false)
      } else {
        setError(`创建文件夹失败: ${result.error}`)
      }
    } catch (err) {
      setError('创建文件夹失败')
    } finally {
      setLoading(false)
    }
  }

  // 面包屑导航
  const renderBreadcrumbs = () => {
    const currentPath = currentPathRef.current
    const parts = currentPath === '/' ? [] : currentPath.split('/').filter(Boolean)
    
    const navigateTo = (index: number) => {
      if (index === -1) {
        console.log('[FileManager] breadcrumb navigateTo: root', { stack: new Error().stack })
        loadDirectory('/')
      } else {
        const path = '/' + parts.slice(0, index + 1).join('/')
        console.log('[FileManager] breadcrumb navigateTo:', { index, path, stack: new Error().stack })
        loadDirectory(path)
      }
    }

    return (
      <nav className="flex items-center space-x-2 text-sm">
          <button
            onClick={() => navigateTo(-1)}
            className="p-1 rounded relative group"
            style={{ color: tc.text }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span className="absolute top-full left-1/2 transform -translate-x-1/2 mt-1 px-2 py-1 text-xs text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50" style={{ backgroundColor: tc.header }}>
              返回根目录
            </span>
          </button>
        {parts.map((part, index) => (
          <React.Fragment key={index}>
            <span style={{ color: tc.muted }}>/</span>
            <button
              onClick={() => navigateTo(index)}
              className="px-2 py-1 rounded"
              style={{ color: tc.text }}
            >
              {part}
            </button>
          </React.Fragment>
        ))}
      </nav>
    )
  }

  // 过滤隐藏文件
  const filteredFiles = files.filter(file => {
    if (showHiddenFiles) {
      return true // 显示所有文件
    }
    // 隐藏以点开头的文件（隐藏文件）
    return !file.name.startsWith('.')
  })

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
      <div className="flex items-center justify-between p-3 border-b" style={{ borderColor: tc.border }}>
        <div className="flex-1">
          {renderBreadcrumbs()}
        </div>
        <div className="flex items-center space-x-1">
          <button
            onClick={navigateUp}
            className="p-2 rounded relative group"
            style={{ backgroundColor: tc.surface, color: tc.text }}
            disabled={currentPathRef.current === '/' || currentPathRef.current === ''}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span className="absolute top-full left-1/2 transform -translate-x-1/2 mt-1 px-2 py-1 text-xs text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50" style={{ backgroundColor: tc.header }}>
              {t.fileManager.parentDir}
            </span>
          </button>
          <button
            onClick={refreshDirectory}
            className="p-2 rounded relative group"
            style={{ backgroundColor: tc.surface, color: tc.text }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className="absolute top-full left-1/2 transform -translate-x-1/2 mt-1 px-2 py-1 text-xs text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50" style={{ backgroundColor: tc.header }}>
              {t.fileManager.refresh}
            </span>
          </button>
          <button
            onClick={handleFileUploadClick}
            className="p-2 text-white rounded relative group"
            style={{ backgroundColor: tc.accent }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <span className="absolute top-full left-1/2 transform -translate-x-1/2 mt-1 px-2 py-1 text-xs text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50" style={{ backgroundColor: tc.header }}>
              {t.fileManager.upload}文件
            </span>
          </button>
          <button
            onClick={handleDownload}
            className={`p-2 text-white rounded relative group`}
            style={{ backgroundColor: tc.success }}
            disabled={selectedFiles.size === 0}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="absolute top-full left-1/2 transform -translate-x-1/2 mt-1 px-2 py-1 text-xs text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50" style={{ backgroundColor: tc.header }}>
              {t.fileManager.download}文件
            </span>
          </button>
          <button
            onClick={() => setShowNewFolderDialog(true)}
            className="p-2 text-white rounded relative group"
            style={{ backgroundColor: tc.warning }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            <span className="absolute top-full left-1/2 transform -translate-x-1/2 mt-1 px-2 py-1 text-xs text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50" style={{ backgroundColor: tc.header }}>
              {t.fileManager.newFolder}
            </span>
          </button>
          <button
            onClick={handleDelete}
            className="p-2 text-white rounded relative group"
            style={{ backgroundColor: tc.danger }}
            disabled={selectedFiles.size === 0}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            <span className="absolute top-full left-1/2 transform -translate-x-1/2 mt-1 px-2 py-1 text-xs text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50" style={{ backgroundColor: tc.header }}>
              删除文件
            </span>
          </button>
          <button
            onClick={() => setShowHiddenFiles(!showHiddenFiles)}
            className="p-2 text-white rounded relative group"
            style={{ backgroundColor: showHiddenFiles ? 'rgba(147,51,234,0.8)' : tc.muted }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {showHiddenFiles ? (
                // {t.fileManager.showHidden}时：完整的眼睛图标
                <>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </>
              ) : (
                // {t.fileManager.hideHidden}时：眼睛图标加虚斜线（从左上到右下）
                <>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} strokeDasharray="3,3" d="M6 6L18 18" />
                </>
              )}
            </svg>
            <span className="absolute top-full left-1/2 transform -translate-x-1/2 mt-1 px-2 py-1 text-xs text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50" style={{ backgroundColor: tc.header }}>
              {showHiddenFiles ? '{t.fileManager.hideHidden}' : '{t.fileManager.showHidden}'}
            </span>
          </button>
          {/* {onClose && (
            <button
              onClick={onClose}
              className="p-2 bg-gray-500 hover:bg-gray-600 dark:bg-gray-600 dark:hover:bg-gray-700 text-white rounded relative group"
              title="关闭文件管理器"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 px-2 py-1 text-xs bg-gray-800 dark:bg-gray-700 text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                关闭文件管理器
              </span>
            </button>
          )} */}
        </div>
      </div>

      {/* 错误显示 */}
      {error && (
        <div className="p-3 border-b" style={{ backgroundColor: `${tc.danger}18`, color: tc.danger, borderColor: `${tc.danger}40` }}>
          <div className="flex items-center">
            <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            {error}
          </div>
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
                {files.length === 0 ? t.fileManager.empty : showHiddenFiles ? t.fileManager.noVisibleFiles : t.fileManager.noVisibleFiles}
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
              <table className="w-full min-w-full">
                <thead style={{ backgroundColor: tc.surface }}>
                  <tr>
                    <th className="w-8 px-2 py-2 text-left" style={{ color: tc.text }}></th>
                    <th className="px-2 py-2 text-left min-w-40" style={{ color: tc.text }}>{t.fileManager.table.name}</th>
                    <th className="px-2 py-2 text-left whitespace-nowrap min-w-20" style={{ color: tc.text }}>{t.fileManager.table.size}</th>
                    <th className="px-2 py-2 text-left whitespace-nowrap min-w-32" style={{ color: tc.text }}>{t.fileManager.table.modified}</th>
                    <th className="px-2 py-2 text-left whitespace-nowrap min-w-24" style={{ color: tc.text }}>{t.fileManager.table.permissions}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFiles.map((file) => (
                    <tr 
                      key={file.name} 
                      className="border-t"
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
                        <div className="flex items-center min-w-0">
                          {getFileIcon(file.type)}
                          <div className="ml-2 min-w-0 flex-1">
                            <span 
                              className="truncate block relative group"
                              style={{ color: tc.text }}
                            >
                              {file.name}
                              <span className="absolute -top-8 left-0 px-2 py-1 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 pointer-events-none" style={{ backgroundColor: tc.header }}>
                                {file.name}
                              </span>
                            </span>
                          </div>
                          {file.type === 'directory' && <span className="ml-1 flex-shrink-0" style={{ color: tc.subtle }}>/</span>}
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
      <div className="p-3 border-t text-sm" style={{ borderColor: tc.border, color: tc.muted }}>
        {files.length} {t.fileManager.status.items}
        {!showHiddenFiles && files.length > filteredFiles.length && (
          <span className="ml-1" style={{ color: tc.subtle }}>（{t.fileManager.status.total} {files.length} {t.fileManager.status.items}，{files.length - filteredFiles.length} {t.fileManager.status.hidden}）</span>
        )}
        ，{t.fileManager.status.selected} {selectedFiles.size} {t.fileManager.status.items}
      </div>

      {/* {t.fileManager.newFolder}对话框 */}
      {showNewFolderDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 p-6 rounded shadow-lg z-50">
            <h3 className="text-lg font-medium mb-4 text-gray-900 dark:text-gray-100">{t.fileManager.newFolder}</h3>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="输入文件夹名称"
              className="w-full px-3 py-2 border rounded mb-4 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100"
              autoFocus
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => {
                  setShowNewFolderDialog(false)
                  setNewFolderName('')
                }}
                className="px-4 py-2 border rounded hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-700 dark:text-gray-300"
              >
                取消
              </button>
              <button
                onClick={handleNewFolder}
                className="px-4 py-2 bg-blue-500 hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700 text-white rounded"
                disabled={!newFolderName.trim()}
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 文件{t.fileManager.upload}对话框 */}
      {showUploadDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 p-6 rounded shadow-lg z-50">
            <h3 className="text-lg font-medium mb-4 text-gray-900 dark:text-gray-100">{t.fileManager.upload}文件</h3>
            <div className="mb-4">
              <p className="mb-2 text-gray-900 dark:text-gray-100">文件: {uploadFile?.name}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">大小: {uploadFile ? formatFileSize(uploadFile.size) : '0 B'}</p>
            </div>
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => {
                  setShowUploadDialog(false)
                  setUploadFile(null)
                }}
                className="px-4 py-2 border rounded hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-700 dark:text-gray-300"
              >
                取消
              </button>
              <button
                onClick={confirmUpload}
                className="px-4 py-2 bg-blue-500 hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700 text-white rounded"
              >
                {t.fileManager.upload}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 注意：我们不再使用隐藏的文件输入，而是直接使用Electron的对话框 */}
    </div>
  )
}