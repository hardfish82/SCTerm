import { Client } from 'ssh2'
import { EventEmitter } from 'events'
import { v4 as uuidv4 } from 'uuid'
import { HostManager } from './host-manager'
import { ConnectionInstance, SSHConnectionOptions } from '../shared/types'

export class ConnectionManager extends EventEmitter {
  private connections: Map<string, ConnectionInstance> = new Map()
  private sshClients: Map<string, Client> = new Map()
  private streams: Map<string, import('ssh2').ClientChannel> = new Map()
  private sftpSessions: Map<string, import('ssh2').SFTPWrapper> = new Map()
  private resourceTimers: Map<string, NodeJS.Timeout> = new Map()
  private resourceInFlight: Set<string> = new Set()
  private remoteOSCache: Map<string, boolean> = new Map()
  private macSysInfoCache: Map<string, { pageSize: number; memoryTotalMB: number }> = new Map()
  private networkStats: Map<string, { lastRxBytes: number; lastTxBytes: number; lastTimestamp: number }> = new Map()

  constructor(private hostManager: HostManager) {
    super()
  }

  createConnection(hostId: string): ConnectionInstance {
    const host = this.hostManager.getHost(hostId)
    if (!host) {
      throw new Error(`Host with id ${hostId} not found`)
    }

    const connectionId = uuidv4()
    const now = Date.now()
    
    const connection: ConnectionInstance = {
      id: connectionId,
      hostId,
      status: 'disconnected',
      createdAt: now
    }

    this.connections.set(connectionId, connection)
    return connection
  }

  async connect(connectionId: string): Promise<void> {
    const connection = this.connections.get(connectionId)
    if (!connection) {
      throw new Error(`Connection with id ${connectionId} not found`)
    }

    const host = this.hostManager.getHost(connection.hostId)
    if (!host) {
      throw new Error(`Host with id ${connection.hostId} not found`)
    }

    connection.status = 'connecting'
    this.connections.set(connectionId, connection)
    this.emit('connection:status', { connectionId, status: 'connecting' })

    try {
      const sshClient = new Client()
      this.sshClients.set(connectionId, sshClient)

      const connectionOptions: SSHConnectionOptions = {
        host: host.host,
        port: host.port,
        username: host.username,
        readyTimeout: 30000,
        keepaliveInterval: 60000,
        keepaliveCountMax: 3
      }

      if (host.password) {
        connectionOptions.password = host.password
      }

      if (host.privateKey) {
        connectionOptions.privateKey = Buffer.from(host.privateKey)
        if (host.passphrase) {
          connectionOptions.passphrase = host.passphrase
        }
      }

      await new Promise<void>((resolve, reject) => {
        sshClient.on('ready', () => {
          sshClient.shell({ term: 'xterm-256color' }, (err, stream) => {
            if (err) {
              reject(err)
              return
            }

            this.streams.set(connectionId, stream)
            
            connection.status = 'connected'
            connection.connectedAt = Date.now()
            this.connections.set(connectionId, connection)

            stream.on('data', (data: Buffer) => {
              this.emit('terminal:data', {
                connectionId,
                data: {
                  data: data.toString(),
                  type: 'stdout'
                }
              })
            })

            stream.on('close', () => {
              // 停止资源监控
              this.stopResourceMonitoring(connectionId)
              
              connection.status = 'disconnected'
              connection.disconnectedAt = Date.now()
              this.connections.set(connectionId, connection)
              this.emit('connection:status', { connectionId, status: 'disconnected' })
            })

            stream.stderr.on('data', (data: Buffer) => {
              this.emit('terminal:data', {
                connectionId,
                data: {
                  data: data.toString(),
                  type: 'stderr'
                }
              })
            })

            console.log(`Connection ${connectionId} connected successfully`)
            
            // 确保连接状态在Map中已更新
            const updatedConnection = this.connections.get(connectionId)
            if (updatedConnection) {
              updatedConnection.status = 'connected'
              updatedConnection.connectedAt = Date.now()
              this.connections.set(connectionId, updatedConnection)
              console.log(`[Connect] Updated connection ${connectionId} status to 'connected' in Map`)
            }
            
            // 发出状态更新事件
            this.emit('connection:status', { connectionId, status: 'connected' })
            console.log(`[Connect] Emitted 'connected' status event for ${connectionId}`)
            
            // 启动资源监控 - 在状态更新后立即启动
            this.startResourceMonitoring(connectionId)
            
            resolve()
          })
        })

        sshClient.on('error', (err) => {
          connection.status = 'error'
          connection.error = err.message
          this.connections.set(connectionId, connection)
          this.emit('connection:status', { connectionId, status: 'error', error: err.message })
          reject(err)
        })

        sshClient.connect(connectionOptions)
      })
    } catch (error) {
      connection.status = 'error'
      connection.error = error instanceof Error ? error.message : 'Unknown error'
      this.connections.set(connectionId, connection)
      this.emit('connection:status', { connectionId, status: 'error', error: connection.error })
      throw error
    }
  }

  disconnect(connectionId: string, silent: boolean = false): void {
    // 停止资源监控
    this.stopResourceMonitoring(connectionId)
    this.remoteOSCache.delete(connectionId)
    this.macSysInfoCache.delete(connectionId)
    this.resourceInFlight.delete(connectionId)
    
    const sshClient = this.sshClients.get(connectionId)
    if (sshClient) {
      sshClient.end()
      this.sshClients.delete(connectionId)
    }

    const stream = this.streams.get(connectionId)
    if (stream) {
      stream.end()
      this.streams.delete(connectionId)
    }

    // 清理SFTP会话
    const sftpSession = this.sftpSessions.get(connectionId)
    if (sftpSession) {
      try {
        sftpSession.end()
      } catch (err) {
        console.warn(`Failed to close SFTP session for connection ${connectionId}:`, err)
      }
      this.sftpSessions.delete(connectionId)
    }

    const connection = this.connections.get(connectionId)
    if (connection && !silent) {
      connection.status = 'disconnected'
      connection.disconnectedAt = Date.now()
      this.connections.set(connectionId, connection)
      this.emit('connection:status', { connectionId, status: 'disconnected' })
    }
  }

  /**
   * 检查连接是否支持SFTP
   */
  hasSFTP(connectionId: string): boolean {
    const connection = this.connections.get(connectionId)
    if (!connection || connection.status !== 'connected') {
      return false
    }
    
    const sshClient = this.sshClients.get(connectionId)
    if (!sshClient) {
      return false
    }
    
    // SSH连接已建立，假设支持SFTP
    // 实际上ssh2库支持SFTP，所以返回true
    return true
  }

  /**
   * 获取SFTP会话
   * 如果不存在，则创建新的SFTP会话
   */
  getSFTP(connectionId: string): Promise<import('ssh2').SFTPWrapper> {
    return new Promise((resolve, reject) => {
      const existingSession = this.sftpSessions.get(connectionId)
      if (existingSession) {
        resolve(existingSession)
        return
      }

      const sshClient = this.sshClients.get(connectionId)
      if (!sshClient) {
        reject(new Error(`SSH client not found for connection ${connectionId}`))
        return
      }

      sshClient.sftp((err, sftp) => {
        if (err) {
          reject(err)
          return
        }
        
        this.sftpSessions.set(connectionId, sftp)
        sftp.on('close', () => {
          if (this.sftpSessions.get(connectionId) === sftp) {
            this.sftpSessions.delete(connectionId)
          }
        })
        resolve(sftp)
      })
    })
  }

  /**
   * 解析波浪线路径为绝对路径
   */
  private resolveTildePath(connectionId: string, path: string): Promise<string> {
    return new Promise((resolve, reject) => {
      // 如果路径以~开头，需要获取绝对路径
      if (path.startsWith('~')) {
        console.log(`Resolving tilde path: ${path}`)
        // 通过执行命令获取用户主目录
        const sshClient = this.sshClients.get(connectionId)
        if (!sshClient) {
          reject(new Error('SSH client not found'))
          return
        }
        
        // 先获取当前用户的主目录
        sshClient.exec('echo $HOME', (err, stream) => {
          if (err) {
            reject(err)
            return
          }
          
          let homeOutput = ''
          stream.on('data', (data: Buffer) => {
            homeOutput += data.toString()
          })
          
          stream.on('close', () => {
            const homeDir = homeOutput.trim()
            console.log(`User home directory: ${homeDir}`)
            
            if (!homeDir) {
              reject(new Error('Could not determine home directory'))
              return
            }
            
            // 将~替换为实际的主目录路径
            const resolvedPath = path.replace(/^~/, homeDir)
            console.log(`Resolved path: ${resolvedPath}`)
            resolve(resolvedPath)
          })
          
          stream.stderr.on('data', (data: Buffer) => {
            console.warn(`stderr while getting home directory: ${data.toString()}`)
          })
        })
      } else {
        // 如果不是波浪线路径，直接返回
        resolve(path)
      }
    })
  }

  /**
   * 获取当前工作目录
   * 使用SFTP的realpath功能获取当前工作目录，这比exec更准确
   * 因为exec创建新的会话，不继承当前shell的工作目录
   */
  async getWorkingDirectory(connectionId: string): Promise<import('../shared/types').GetWorkingDirectoryResult> {
    try {
      const sftp = await this.getSFTP(connectionId)
      
      return new Promise((resolve) => {
        // 使用SFTP的realpath获取当前目录的真实路径
        sftp.realpath('.', (err, absPath) => {
          if (err) {
            console.error(`Failed to get realpath for connection ${connectionId}:`, err)
            
            // 如果SFTP失败，尝试通过exec执行pwd（作为后备方案）
            const sshClient = this.sshClients.get(connectionId)
            if (!sshClient) {
              resolve({
                success: false,
                error: 'SSH client not found'
              })
              return
            }

            // 使用ssh2的exec功能静默执行pwd命令
            const command = 'pwd'
            sshClient.exec(command, (execErr, stream) => {
              if (execErr) {
                console.error(`Both SFTP and exec failed for connection ${connectionId}:`, execErr)
                resolve({
                  success: false,
                  error: `Failed to get working directory: ${err.message} (exec also failed: ${execErr.message})`
                })
                return
              }

              let output = ''
              stream.on('data', (data: Buffer) => {
                output += data.toString()
              })

              stream.on('close', () => {
                console.log(`Got working directory via exec for ${connectionId}: ${output.trim()}`)
                resolve({
                  success: true,
                  path: output.trim()
                })
              })

              stream.stderr.on('data', (data: Buffer) => {
                console.warn(`stderr from pwd command: ${data.toString()}`)
              })
            })
          } else {
            console.log(`Got working directory via SFTP for ${connectionId}: ${absPath}`)
            resolve({
              success: true,
              path: absPath
            })
          }
        })
      })
    } catch (error) {
      console.error(`Failed to get working directory for connection ${connectionId}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * 列出远程目录内容
   */
  async listDirectory(connectionId: string, path: string = '.'): Promise<import('../shared/types').ListDirectoryResult> {
    try {
      const sftp = await this.getSFTP(connectionId)
      
      return new Promise(async (resolve) => {
        try {
          // 解析路径（如果需要的话）
          const resolvedPath = await this.resolveTildePath(connectionId, path)
          console.log(`Listing directory with resolved path: ${resolvedPath}`)
          
          sftp.readdir(resolvedPath, (err, list) => {
            if (err) {
              console.error(`Failed to list directory ${resolvedPath}:`, err)
              resolve({
                success: false,
                path: resolvedPath,
                files: [],
                error: err.message
              })
              return
            }
            
            // 转换文件列表为前端需要的格式
            const files = list.map(item => {
              // 从长格式文件名中提取信息
              const stats = item.longname
              let type: import('../shared/types').FileType = 'file'
              let permissions = ''
              let owner = ''
              let group = ''
              
              if (stats) {
                // 解析长格式：-NNNN owner group size date time name
                const parts = stats.trim().split(/\s+/)
                if (parts.length >= 9) {
                  permissions = parts[0]
                  // 判断文件类型
                  if (permissions.startsWith('d')) {
                    type = 'directory'
                  } else if (permissions.startsWith('l')) {
                    type = 'symlink'
                  }
                  
                  // 尝试提取owner和group
                  if (parts.length >= 9) {
                    owner = parts[2] || ''
                    group = parts[3] || ''
                  }
                }
              }
              
              // 构建完整路径，避免根路径拼出 //filename
              const normalizedBase = resolvedPath === '/' ? '' : resolvedPath.replace(/\/+$/, '')
              const fullPath = resolvedPath === '.' ? item.filename : `${normalizedBase}/${item.filename}`
              
              return {
                name: item.filename,
                path: fullPath,
                type,
                size: item.attrs?.size || 0,
                permissions: permissions || '----------',
                owner: owner || 'unknown',
                group: group || 'unknown',
                modifiedTime: item.attrs?.mtime ? item.attrs.mtime * 1000 : Date.now(),
                accessedTime: item.attrs?.atime ? item.attrs.atime * 1000 : Date.now()
              }
            })
            
            console.log(`Found ${files.length} files in ${resolvedPath}`)
            resolve({
              success: true,
              path: resolvedPath,
              files
            })
          })
        } catch (error) {
          console.error(`Failed to resolve path ${path}:`, error)
          resolve({
            success: false,
            path,
            files: [],
            error: `Failed to resolve path: ${error instanceof Error ? error.message : String(error)}`
          })
        }
      })
    } catch (error) {
      console.error(`Failed to get SFTP session for connection ${connectionId}:`, error)
      return {
        success: false,
        path,
        files: [],
        error: error instanceof Error ? error.message : 'Failed to get SFTP session'
      }
    }
  }

  /**
   * 上传文件到远程服务器
   */
  async uploadFile(
    connectionId: string, 
    localPath: string, 
    remotePath: string
  ): Promise<import('../shared/types').SFTPOperationResult> {
    try {
      // 解析远程路径（如果需要的话）
      const resolvedRemotePath = await this.resolveTildePath(connectionId, remotePath)
      console.log(`Uploading file: local=${localPath}, remote=${resolvedRemotePath}`)
      
      // 检查本地文件是否存在
      const fs = require('fs')
      if (!fs.existsSync(localPath)) {
        throw new Error(`Local file not found: ${localPath}`)
      }

      const stats = fs.statSync(localPath)
      if (!stats.isFile()) {
        throw new Error(`Local path is not a file: ${localPath}`)
      }

      const sftp = await this.getSFTP(connectionId)
      
      return new Promise((resolve) => {
        // 获取远程文件写入流
        const writeStream = sftp.createWriteStream(resolvedRemotePath)
        
        // 创建本地文件读流
        const readStream = fs.createReadStream(localPath)
        
        let transferred = 0
        const fileSize = stats.size
        
        // 进度事件
        readStream.on('data', (chunk: Buffer) => {
          transferred += chunk.length
          const progress = fileSize > 0 ? (transferred / fileSize) * 100 : 0
          
          // 发送进度事件（如果前端需要的话）
          this.emit('transfer:progress', {
            connectionId,
            fileName: require('path').basename(localPath),
            progress,
            transferred,
            total: fileSize,
            type: 'upload'
          })
        })

        // 错误处理
        readStream.on('error', (err: Error) => {
          console.error(`Read stream error for ${localPath}:`, err)
          writeStream.destroy()
          resolve({
            success: false,
            error: `Read stream error: ${err.message}`
          })
        })

        writeStream.on('error', (err: Error) => {
          console.error(`Write stream error for ${resolvedRemotePath}:`, err)
          readStream.destroy()
          resolve({
            success: false,
            error: `Write stream error: ${err.message}`
          })
        })

        writeStream.on('close', () => {
          console.log(`Upload completed: ${localPath} → ${resolvedRemotePath} (${transferred} bytes)`)
          resolve({
            success: true,
            message: `File uploaded successfully (${transferred} bytes)`
          })
        })

        // 连接流
        readStream.pipe(writeStream)
      })
    } catch (error) {
      console.error(`Upload failed for ${localPath}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Upload failed'
      }
    }
  }

  /**
   * 从远程服务器下载文件
   */
  async downloadFile(
    connectionId: string, 
    remotePath: string, 
    localPath: string
  ): Promise<import('../shared/types').SFTPOperationResult> {
    try {
      // 解析远程路径（如果需要的话）
      const resolvedRemotePath = await this.resolveTildePath(connectionId, remotePath)
      console.log(`Downloading file: remote=${resolvedRemotePath}, local=${localPath}`)
      
      const sftp = await this.getSFTP(connectionId)
      const fs = require('fs')
      const path = require('path')
      
      return new Promise((resolve) => {
        // 获取文件信息以确定大小
        sftp.stat(resolvedRemotePath, (statErr: Error | undefined, stat: import('ssh2').Stats) => {
          if (statErr) {
            console.error(`Failed to stat remote file ${resolvedRemotePath}:`, statErr)
            resolve({
              success: false,
              error: `Failed to stat remote file: ${statErr.message}`
            })
            return
          }

          if (!stat.isFile()) {
            resolve({
              success: false,
              error: `Remote path is not a file: ${resolvedRemotePath}`
            })
            return
          }

          // 确保本地目录存在
          const dir = path.dirname(localPath)
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
          }

          // 获取远程文件读取流
          const readStream = sftp.createReadStream(resolvedRemotePath)
          
          // 创建本地文件写入流
          const writeStream = fs.createWriteStream(localPath)
          
          let transferred = 0
          const fileSize = stat.size
          
          // 进度事件
          readStream.on('data', (chunk: Buffer) => {
            transferred += chunk.length
            const progress = fileSize > 0 ? (transferred / fileSize) * 100 : 0
            
            // 发送进度事件（如果前端需要的话）
            this.emit('transfer:progress', {
              connectionId,
              fileName: path.basename(resolvedRemotePath),
              progress,
              transferred,
              total: fileSize,
              type: 'download'
            })
          })

          // 错误处理
          readStream.on('error', (err: Error) => {
            console.error(`Read stream error for ${resolvedRemotePath}:`, err)
            writeStream.destroy()
            resolve({
              success: false,
              error: `Read stream error: ${err.message}`
            })
          })

          writeStream.on('error', (err: Error) => {
            console.error(`Write stream error for ${localPath}:`, err)
            readStream.destroy()
            resolve({
              success: false,
              error: `Write stream error: ${err.message}`
            })
          })

          writeStream.on('close', () => {
            console.log(`Download completed: ${resolvedRemotePath} → ${localPath} (${transferred} bytes)`)
            resolve({
              success: true,
              message: `File downloaded successfully (${transferred} bytes)`
            })
          })

          // 连接流
          readStream.pipe(writeStream)
        })
      })
    } catch (error) {
      console.error(`Download failed for ${remotePath}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Download failed'
      }
    }
  }

  /**
   * 删除远程文件
   */
  async deleteFile(connectionId: string, path: string): Promise<import('../shared/types').SFTPOperationResult> {
    try {
      const resolvedPath = await this.resolveTildePath(connectionId, path)
      console.log(`Deleting remote file: ${resolvedPath}`)
      
      const sftp = await this.getSFTP(connectionId)
      
      return new Promise((resolve) => {
        sftp.unlink(resolvedPath, (err) => {
          if (err) {
            console.error(`Failed to delete file ${resolvedPath}:`, err)
            resolve({
              success: false,
              error: `Failed to delete file: ${err.message}`
            })
            return
          }
          
          console.log(`File deleted: ${resolvedPath}`)
          resolve({
            success: true,
            message: 'File deleted successfully'
          })
        })
      })
    } catch (error) {
      console.error(`Delete failed for ${path}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Delete failed'
      }
    }
  }

  /**
   * 重命名远程文件
   */
  async renameFile(
    connectionId: string, 
    oldPath: string, 
    newPath: string
  ): Promise<import('../shared/types').SFTPOperationResult> {
    try {
      const resolvedOldPath = await this.resolveTildePath(connectionId, oldPath)
      const resolvedNewPath = await this.resolveTildePath(connectionId, newPath)
      console.log(`Renaming file: ${resolvedOldPath} → ${resolvedNewPath}`)
      
      const sftp = await this.getSFTP(connectionId)
      
      return new Promise((resolve) => {
        sftp.rename(resolvedOldPath, resolvedNewPath, (err) => {
          if (err) {
            console.error(`Failed to rename file ${resolvedOldPath}:`, err)
            resolve({
              success: false,
              error: `Failed to rename file: ${err.message}`
            })
            return
          }
          
          console.log(`File renamed: ${resolvedOldPath} → ${resolvedNewPath}`)
          resolve({
            success: true,
            message: 'File renamed successfully'
          })
        })
      })
    } catch (error) {
      console.error(`Rename failed for ${oldPath}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Rename failed'
      }
    }
  }

  /**
   * 创建远程目录
   */
  async createDirectory(connectionId: string, path: string): Promise<import('../shared/types').SFTPOperationResult> {
    try {
      const resolvedPath = await this.resolveTildePath(connectionId, path)
      console.log(`Creating remote directory: ${resolvedPath}`)
      
      const sftp = await this.getSFTP(connectionId)
      
      return new Promise((resolve) => {
        sftp.mkdir(resolvedPath, (err) => {
          if (err) {
            console.error(`Failed to create directory ${resolvedPath}:`, err)
            resolve({
              success: false,
              error: `Failed to create directory: ${err.message}`
            })
            return
          }
          
          console.log(`Directory created: ${resolvedPath}`)
          resolve({
            success: true,
            message: 'Directory created successfully'
          })
        })
      })
    } catch (error) {
      console.error(`Create directory failed for ${path}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Create directory failed'
      }
    }
  }

  /**
   * 删除远程目录
   */
  async removeDirectory(connectionId: string, path: string): Promise<import('../shared/types').SFTPOperationResult> {
    try {
      const resolvedPath = await this.resolveTildePath(connectionId, path)
      console.log(`Removing remote directory: ${resolvedPath}`)
      
      const sftp = await this.getSFTP(connectionId)
      
      return new Promise((resolve) => {
        sftp.rmdir(resolvedPath, (err) => {
          if (err) {
            console.error(`Failed to remove directory ${resolvedPath}:`, err)
            resolve({
              success: false,
              error: `Failed to remove directory: ${err.message}`
            })
            return
          }
          
          console.log(`Directory removed: ${resolvedPath}`)
          resolve({
            success: true,
            message: 'Directory removed successfully'
          })
        })
      })
    } catch (error) {
      console.error(`Remove directory failed for ${path}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Remove directory failed'
      }
    }
  }

  /**
   * 获取文件统计信息
   */
  async getFileStats(connectionId: string, path: string): Promise<import('../shared/types').FileStats> {
    try {
      const resolvedPath = await this.resolveTildePath(connectionId, path)
      const sftp = await this.getSFTP(connectionId)
      
      return new Promise((resolve, reject) => {
        sftp.stat(resolvedPath, (err, stat) => {
          if (err) {
            reject(new Error(`Failed to get file stats for ${resolvedPath}: ${err.message}`))
            return
          }
          
          const type: import('../shared/types').FileType = 
            stat.isDirectory() ? 'directory' :
            stat.isFile() ? 'file' :
            stat.isSymbolicLink() ? 'symlink' : 'other'
          
          const fileStats: import('../shared/types').FileStats = {
            name: require('path').basename(resolvedPath),
            path: resolvedPath,
            type,
            size: stat.size,
            permissions: this.parsePermissions(stat.mode),
            owner: String(stat.uid),
            group: String(stat.gid),
            modifiedTime: stat.mtime ? stat.mtime * 1000 : Date.now(),
            accessedTime: stat.atime ? stat.atime * 1000 : Date.now()
          }
          
          resolve(fileStats)
        })
      })
    } catch (error) {
      throw error instanceof Error ? error : new Error('Failed to get file stats')
    }
  }

  /**
   * 将文件模式转换为权限字符串
   */
  private parsePermissions(mode: number): string {
    const permissions = [
      (mode & 0o4000) ? 's' : '-',
      (mode & 0o2000) ? 's' : '-',
      (mode & 0o1000) ? 't' : '-',
      
      (mode & 0o400) ? 'r' : '-',
      (mode & 0o200) ? 'w' : '-',
      (mode & 0o100) ? 'x' : '-',
      
      (mode & 0o040) ? 'r' : '-',
      (mode & 0o020) ? 'w' : '-',
      (mode & 0o010) ? 'x' : '-',
      
      (mode & 0o004) ? 'r' : '-',
      (mode & 0o002) ? 'w' : '-',
      (mode & 0o001) ? 'x' : '-'
    ]
    
    // 处理setuid, setgid, sticky bit
    if (permissions[0] === 's') permissions[0] = (mode & 0o400) ? 'S' : 's'
    if (permissions[1] === 's') permissions[1] = (mode & 0o200) ? 'S' : 's'
    if (permissions[2] === 't') permissions[2] = (mode & 0o100) ? 'T' : 't'
    
    return permissions.join('')
  }

  /**
   * 重新连接
   * 断开当前连接并尝试重新连接
   */
  async reconnect(connectionId: string): Promise<void> {
    const connection = this.connections.get(connectionId)
    if (!connection) {
      throw new Error(`Connection with id ${connectionId} not found`)
    }

    // 更新连接状态为重新连接中
    connection.status = 'reconnecting'
    this.connections.set(connectionId, connection)
    this.emit('connection:status', { connectionId, status: 'reconnecting' })

    try {
      // 先静默断开当前连接，避免发出多余的 disconnected 事件
      this.disconnect(connectionId, true)
      
      // 等待一小段时间确保连接已完全断开
      await new Promise(resolve => setTimeout(resolve, 500))
      
      // 重新连接
      await this.connect(connectionId)
      
      console.log(`Connection ${connectionId} reconnected successfully`)
      
      // 确保资源监控已启动
      const updatedConnection = this.connections.get(connectionId)
      if (updatedConnection && updatedConnection.status === 'connected') {
        console.log(`[Reconnect] Ensuring resource monitoring is started for ${connectionId}`)
        this.startResourceMonitoring(connectionId)
      }
    } catch (error) {
      connection.status = 'error'
      connection.error = error instanceof Error ? error.message : '重新连接失败'
      this.connections.set(connectionId, connection)
      this.emit('connection:status', { 
        connectionId, 
        status: 'error', 
        error: connection.error 
      })
      throw error
    }
  }

  /**
   * 尝试自动重新连接（失败后自动重试）
   * 为防止高耗电，添加重试限制：最大3次重试，每次间隔递增
   */
  async autoReconnect(connectionId: string, maxRetries: number = 3): Promise<void> {
    const connection = this.connections.get(connectionId)
    if (!connection) {
      return
    }

    // 如果连接状态已经是错误或断开，避免不必要的重试
    if (connection.status === 'error' || connection.status === 'disconnected') {
      console.log(`连接 ${connectionId} 状态为 ${connection.status}，跳过自动重试`)
      return
    }

    let retryCount = 0
    let lastError: Error | null = null

    while (retryCount < maxRetries) {
      try {
        console.log(`尝试重新连接 ${connectionId} (尝试 ${retryCount + 1}/${maxRetries})`)
        await this.reconnect(connectionId)
        console.log(`重新连接 ${connectionId} 成功`)
        return // 连接成功
      } catch (error) {
        lastError = error as Error
        retryCount++
        
        if (retryCount < maxRetries) {
          // 等待一段时间后重试（指数退避，最大等待10秒）
          const delay = Math.min(10000, 2000 * Math.pow(2, retryCount))
          console.log(`重新连接失败，${delay}ms 后重试...`)
          
          // 在等待期间检查连接状态，如果状态改变则停止重试
          const currentConnection = this.connections.get(connectionId)
          if (!currentConnection || 
              currentConnection.status === 'disconnected' || 
              currentConnection.status === 'error') {
            console.log(`连接 ${connectionId} 状态变为 ${currentConnection?.status}，停止自动重试`)
            break
          }
          
          await new Promise(resolve => setTimeout(resolve, delay))
        }
      }
    }

    // 所有重试都失败
    if (retryCount >= maxRetries) {
      console.error(`重新连接失败，已尝试 ${maxRetries} 次:`, lastError)
      // 更新连接状态为错误
      const currentConnection = this.connections.get(connectionId)
      if (currentConnection) {
        currentConnection.status = 'error'
        currentConnection.error = lastError?.message || '自动重试失败'
        this.connections.set(connectionId, currentConnection)
        this.emit('connection:status', { 
          connectionId, 
          status: 'error', 
          error: currentConnection.error 
        })
      }
      throw lastError || new Error('重新连接失败')
    }
  }

  writeToTerminal(connectionId: string, data: string): void {
    const stream = this.streams.get(connectionId)
    if (stream) {
      stream.write(data)
    }
  }

  resizeTerminal(connectionId: string, cols: number, rows: number): void {
    const stream = this.streams.get(connectionId)
    if (stream) {
      stream.setWindow(rows, cols, rows, cols)
    }
  }

  listConnections(): ConnectionInstance[] {
    return Array.from(this.connections.values())
  }

  getConnection(connectionId: string): ConnectionInstance | null {
    return this.connections.get(connectionId) || null
  }

  getActiveConnections(): ConnectionInstance[] {
    return Array.from(this.connections.values()).filter(
      conn => conn.status === 'connected' || conn.status === 'connecting'
    )
  }

  cleanup(): void {
    for (const [connectionId] of this.sshClients) {
      this.disconnect(connectionId)
    }
    this.sshClients.clear()
    this.streams.clear()
    this.connections.clear()
    
    // 清理资源监控定时器
    for (const timer of this.resourceTimers.values()) {
      clearInterval(timer)
    }
    this.resourceTimers.clear()
    this.resourceInFlight.clear()
    this.remoteOSCache.clear()
    this.macSysInfoCache.clear()
    this.networkStats.clear()
  }

  // 开始资源监控
  startResourceMonitoring(connectionId: string): void {
    const connection = this.connections.get(connectionId)
    if (!connection) {
      console.log(`[ResourceMonitor] Cannot start monitoring for ${connectionId}: connection not found`)
      return
    }
    
    if (connection.status !== 'connected') {
      console.log(`[ResourceMonitor] Cannot start monitoring for ${connectionId}: status=${connection.status} (expected 'connected')`)
      return
    }

    // console.log(`[ResourceMonitor] Starting resource monitoring for connection ${connectionId}`)

    // 如果已经有定时器，先清除
    const existingTimer = this.resourceTimers.get(connectionId)
    if (existingTimer) {
      console.log(`[ResourceMonitor] Clearing existing timer for ${connectionId}`)
      clearInterval(existingTimer)
    }

    // 首次立即获取
    setTimeout(() => {
      this.updateResourceMetrics(connectionId)
    }, 100) // 小延迟确保状态已同步

    // 每3秒轮询一次，确保刷新及时
    const timer = setInterval(() => {
      // 检查连接是否仍然活跃 - 每次都从Map中获取最新状态
      const currentConnection = this.connections.get(connectionId)
      if (currentConnection && currentConnection.status === 'connected') {
        this.updateResourceMetrics(connectionId)
      } else {
        // 连接状态不是connected，停止监控
        console.log(`[ResourceMonitor] Connection ${connectionId} status changed to ${currentConnection?.status}, stopping monitoring`)
        this.stopResourceMonitoring(connectionId)
      }
    }, 3000)

    this.resourceTimers.set(connectionId, timer)
    // console.log(`[ResourceMonitor] Resource monitoring timer started for ${connectionId}`)
  }

  // 停止资源监控
  stopResourceMonitoring(connectionId: string): void {
    const timer = this.resourceTimers.get(connectionId)
    if (timer) {
      clearInterval(timer)
      this.resourceTimers.delete(connectionId)
    }
    this.resourceInFlight.delete(connectionId)
    this.networkStats.delete(connectionId)
  }

  // 暂停资源监控
  pauseResourceMonitoring(): void {
    for (const [connectionId, timer] of this.resourceTimers) {
      clearInterval(timer)
      this.resourceTimers.delete(connectionId)
    }
    this.resourceInFlight.clear()
  }

  // 恢复资源监控
  resumeResourceMonitoring(): void {
    for (const connectionId of this.sshClients.keys()) {
      const connection = this.connections.get(connectionId)
      if (connection && connection.status === 'connected') {
        this.startResourceMonitoring(connectionId)
      }
    }
  }

  // 更新资源指标
  private async updateResourceMetrics(connectionId: string): Promise<void> {
    if (this.resourceInFlight.has(connectionId)) {
      return
    }
    this.resourceInFlight.add(connectionId)
    try {
      // console.log(`[ResourceMonitor] Starting to update metrics for ${connectionId}`)
      const metrics = await this.getResourceMetrics(connectionId)
      const connection = this.connections.get(connectionId)
      if (connection) {
        connection.resourceMetrics = metrics
        this.connections.set(connectionId, connection)
        this.emit('resource:metrics', { connectionId, metrics })
        // console.log(`[ResourceMonitor] Successfully updated metrics for ${connectionId}:`, {
        //   cpu: metrics.cpu.usage,
        //   memory: metrics.memory.usage,
        //   disk: metrics.disk.usage
        // })
      } else {
        console.warn(`[ResourceMonitor] Connection ${connectionId} not found`)
      }
    } catch (error) {
      console.error(`[ResourceMonitor] Failed to update resource metrics for connection ${connectionId}:`, error)
      // 即使失败也发送一个空指标，避免显示"未连接"
      const connection = this.connections.get(connectionId)
      if (connection && connection.status === 'connected') {
        const emptyMetrics: import('../shared/types').ResourceMetrics = {
          cpu: { usage: 0, loadAverage: undefined },
          memory: { total: 0, used: 0, free: 0, usage: 0 },
          disk: { total: 0, used: 0, free: 0, usage: 0, mountPoint: '/' },
          network: { 
            uploadSpeed: 0, 
            downloadSpeed: 0, 
            uploadTotal: 0, 
            downloadTotal: 0, 
            interface: 'eth0' 
          },
          timestamp: Date.now()
        }
        connection.resourceMetrics = emptyMetrics
        this.connections.set(connectionId, connection)
        this.emit('resource:metrics', { connectionId, metrics: emptyMetrics })
      }
    } finally {
      this.resourceInFlight.delete(connectionId)
    }
  }

  // 获取资源指标 - 支持 Linux 和 macOS
  async getResourceMetrics(connectionId: string): Promise<import('../shared/types').ResourceMetrics> {
    const sshClient = this.sshClients.get(connectionId)
    if (!sshClient) {
      throw new Error(`SSH client not found for connection ${connectionId}`)
    }

    const now = Date.now()
    const timestamp = now

    // 检测远程系统类型（每个连接只检测一次并缓存）
    let isMac = this.remoteOSCache.get(connectionId)
    if (isMac === undefined) {
      isMac = false
      try {
        const sysType = await this.executeSSHCommand(sshClient, 'uname -s', 5000)
        if (sysType) {
          isMac = sysType.toLowerCase().includes('darwin')
          this.remoteOSCache.set(connectionId, isMac)
        }
      } catch (error) {
        console.warn('[ResourceMonitor] Failed to detect system type, assuming Linux:', error)
      }
    }

    // 根据系统类型构建命令
    let commands: string[]
    if (isMac) {
      // macOS 命令
      commands = [
        // CPU使用率 - macOS使用top命令
        "top -l 1 -n 0 | grep 'CPU usage' | awk '{print $3}' | sed 's/%//' 2>/dev/null || echo '0'",
        // 内存信息 - macOS格式: PhysMem: 16G (4096M used) 4G unused
        "vm_stat | head -5 && sysctl -n hw.memsize && top -l 1 -n 0 | grep 'PhysMem' 2>/dev/null || echo '0 0 0'",
        // 磁盘信息 - macOS APFS 下 / 仅为只读系统卷，优先读取 /System/Volumes/Data 并按 (Total - Avail) 计算 APFS 容器真实已用空间
        "(df -k /System/Volumes/Data 2>/dev/null || df -k /) | tail -1 | awk '{total=$2; avail=$4; used=total-avail; if(used<0) used=$3; pct=(total>0)?(used*100/total):0; printf \"%.2f %.2f %.1f\\n\", total/1048576, used/1048576, pct}' 2>/dev/null || echo '0 0 0'",
        // 网络信息 - macOS使用netstat，取en0接口的<Link>行(第一行)，提取Ibytes(7)和Obytes(10)
        "netstat -ib | awk '/^en0 / && /<Link/ {print \$7, \$10; exit}' 2>/dev/null || echo '0 0'"
      ]
    } else {
      // Linux 命令
      commands = [
        // CPU使用率 - 使用mpstat替代top，更兼容且准确的CPU使用率计算
        "mpstat 1 1 | grep 'all' | awk '{print 100 - $NF}' 2>/dev/null || top -bn1 | grep '%Cpu(s)' | awk -F '[ ,]+' '{for(i=1;i<=NF;i++) if($i ~ /id/) {print 100 - $(i-1); exit}}' 2>/dev/null || echo '0'",
        // 内存信息
        "free -m | grep 'Mem:' | awk '{print $2, $3, $4}' 2>/dev/null || echo '0 0 0'",
        // 磁盘信息 - Linux df -h 输出: Filesystem Size Used Avail Use% Mounted
        "df -h / | tail -1 | awk '{print \$2, \$3, \$5}' | sed 's/%//' 2>/dev/null || echo '0G 0G 0'",
        // 网络信息 - 通过 /sys/class/net/<iface>/device 识别物理网卡，汇总所有物理接口的收发字节
        "(for iface in $(ls /sys/class/net/ 2>/dev/null); do [ -e /sys/class/net/$iface/device ] && echo $(cat /sys/class/net/$iface/statistics/rx_bytes) $(cat /sys/class/net/$iface/statistics/tx_bytes); done | awk '{rx+=$1; tx+=$2} END {print rx+0, tx+0}') 2>/dev/null || echo '0 0'"
      ]
    }

    const results = await Promise.all(
      commands.map(cmd => this.executeSSHCommand(sshClient, cmd, 6000).catch(() => '0'))
    )

    // 解析CPU
    let cpuUsage = 0
    if (isMac) {
      // macOS: 直接获取百分比数值
      cpuUsage = parseFloat(results[0]) || 0
    } else {
      // Linux: 原有逻辑
      cpuUsage = parseFloat(results[0]) || 0
    }
    
    // 解析内存
    let memoryTotal = 0
    let memoryUsed = 0
    let memoryFree = 0
    let memoryUsage = 0
    
    if (isMac) {
      // macOS内存解析，pageSize 和总内存每个连接只查询一次并缓存
      const memLine = results[1]
      const lines = memLine.split('\n')
      let sysInfo = this.macSysInfoCache.get(connectionId)
      if (!sysInfo) {
        let pageSize = 4096
        let totalMB = 0
        try {
          const [pageSizeResult, memsizeResult] = await Promise.all([
            this.executeSSHCommand(sshClient, 'sysctl -n hw.pagesize', 5000),
            this.executeSSHCommand(sshClient, 'sysctl -n hw.memsize', 5000)
          ])
          pageSize = parseInt(pageSizeResult.trim()) || 4096
          totalMB = Math.round(parseInt(memsizeResult.trim()) / (1024 * 1024))
        } catch {
          // ignore
        }
        sysInfo = { pageSize, memoryTotalMB: totalMB }
        if (totalMB > 0) {
          this.macSysInfoCache.set(connectionId, sysInfo)
        }
      }
      const { pageSize, memoryTotalMB } = sysInfo
      memoryTotal = memoryTotalMB
      
      // 解析vm_stat输出
      let freePages = 0
      let activePages = 0
      let wiredPages = 0
      let compressedPages = 0
      
      for (const line of lines) {
        const match = line.match(/Pages\s+(\w+):\s+(\d+)/)
        if (match) {
          const [, type, count] = match
          const pages = parseInt(count)
          switch (type.toLowerCase()) {
            case 'free': freePages = pages; break
            case 'active': activePages = pages; break
            case 'wired': wiredPages = pages; break
            case 'compressed': compressedPages = pages; break
          }
        }
      }
      
      // 计算已使用内存 = active + wired + compressed
      memoryUsed = Math.round((activePages + wiredPages + compressedPages) * pageSize / (1024 * 1024))
      memoryFree = Math.round(freePages * pageSize / (1024 * 1024))
      memoryUsage = memoryTotal > 0 ? (memoryUsed / memoryTotal) * 100 : 0
    } else {
      // Linux 内存解析
      const memoryParts = results[1].trim().split(/\s+/)
      memoryTotal = parseFloat(memoryParts[0]) || 0
      memoryUsed = parseFloat(memoryParts[1]) || 0
      memoryFree = parseFloat(memoryParts[2]) || 0
      memoryUsage = memoryTotal > 0 ? (memoryUsed / memoryTotal) * 100 : 0
    }
    
    // 解析磁盘 - Linux和macOS的df -h输出格式一致: Size Used Avail Use%
    const diskParts = results[2].trim().split(/\s+/)
    let diskTotal = 0
    let diskUsed = 0
    let diskUsage = 0
    
    if (diskParts.length >= 3) {
      const totalStr = diskParts[0]  // 总大小
      const usedStr = diskParts[1]   // 已用大小
      diskUsage = parseFloat(diskParts[2]) || 0
      
      diskTotal = this.parseStorageSize(totalStr)
      diskUsed = this.parseStorageSize(usedStr)
    }
    
    // 解析网络
    const networkParts = results[3].trim().split(/\s+/)
    const rxBytes = parseFloat(networkParts[0]) || 0
    const txBytes = parseFloat(networkParts[1]) || 0
    
    // 计算网络速度
    const lastStats = this.networkStats.get(connectionId)
    let uploadSpeed = 0
    let downloadSpeed = 0
    
    if (lastStats) {
      const timeDiff = (now - lastStats.lastTimestamp) / 1000 // 秒
      
      if (timeDiff > 0) {
        downloadSpeed = (rxBytes - lastStats.lastRxBytes) / timeDiff / 1024 // KB/s
        uploadSpeed = (txBytes - lastStats.lastTxBytes) / timeDiff / 1024 // KB/s
        
        // 过滤掉异常值：如果速度突然变得非常大（可能是计数器重置），则设为0
        if (downloadSpeed < 0 || downloadSpeed > 1000000) {
          downloadSpeed = 0
        }
        if (uploadSpeed < 0 || uploadSpeed > 1000000) {
          uploadSpeed = 0
        }
      }
    }
    
    // 更新网络统计
    this.networkStats.set(connectionId, {
      lastRxBytes: rxBytes,
      lastTxBytes: txBytes,
      lastTimestamp: now
    })

    return {
      cpu: {
        usage: Math.min(100, Math.max(0, cpuUsage)),
        loadAverage: undefined
      },
      memory: {
        total: memoryTotal,
        used: memoryUsed,
        free: memoryFree,
        usage: Math.min(100, Math.max(0, memoryUsage))
      },
      disk: {
        total: diskTotal,
        used: diskUsed,
        free: diskTotal - diskUsed,
        usage: Math.min(100, Math.max(0, diskUsage)),
        mountPoint: '/'
      },
      network: {
        uploadSpeed: Math.max(0, uploadSpeed),
        downloadSpeed: Math.max(0, downloadSpeed),
        uploadTotal: txBytes / 1024, // KB
        downloadTotal: rxBytes / 1024, // KB
        interface: isMac ? 'en0' : 'all'
      },
      timestamp
    }
  }

  // 执行SSH命令（带超时保护，防止单个通道卡死阻塞后续轮询）
  private async executeSSHCommand(sshClient: Client, command: string, timeoutMs: number = 10000): Promise<string> {
    return new Promise((resolve, reject) => {
      let settled = false
      let activeStream: import('ssh2').ClientChannel | null = null

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true
          try {
            activeStream?.close()
          } catch {
            // ignore
          }
          reject(new Error(`SSH command timed out after ${timeoutMs}ms`))
        }
      }, timeoutMs)

      sshClient.exec(command, (err, stream) => {
        if (err) {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            reject(err)
          }
          return
        }

        activeStream = stream
        let output = ''

        stream.on('data', (data: Buffer) => {
          output += data.toString()
        })

        stream.on('error', (streamErr: Error) => {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            reject(streamErr)
          }
        })

        stream.on('close', () => {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            resolve(output.trim())
          }
        })

        stream.stderr.on('data', () => {
          // 忽略stderr，有些命令可能会输出警告
        })
      })
    })
  }

  /**
   * 在远程主机上执行命令并返回 stdout 输出
   * 用于获取 history、环境变量等
   */
  async execCommand(connectionId: string, command: string): Promise<{ success: boolean; output: string; error?: string }> {
    const sshClient = this.sshClients.get(connectionId)
    if (!sshClient) {
      return { success: false, output: '', error: 'SSH client not found' }
    }

    try {
      const output = await this.executeSSHCommand(sshClient, command)
      return { success: true, output }
    } catch (error) {
      return { success: false, output: '', error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

  // 解析存储大小字符串 - 支持 Linux (926Gi) 和标准格式 (926G, 1.2T)
  private parseStorageSize(sizeStr: string): number {
    if (!sizeStr) return 0
    
    // 支持 Linux 格式 (926Gi, 1Ti) 和标准格式 (926G, 1.2T, 500M)
    const match = sizeStr.match(/^(\d+(?:\.\d+)?)([GMKT])?i?$/)
    if (!match) return 0
    
    const value = parseFloat(match[1])
    const unit = (match[2] || '').toUpperCase()
    
    switch (unit) {
      case 'T': return value * 1024 // TB to GB
      case 'G': return value // GB
      case 'M': return value / 1024 // MB to GB
      case 'K': return value / (1024 * 1024) // KB to GB
      default: return value // 无单位或空单位，假设是GB
    }
  }
}
