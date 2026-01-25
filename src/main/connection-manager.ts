import { Client } from 'ssh2'
import { EventEmitter } from 'events'
import { v4 as uuidv4 } from 'uuid'
import { HostManager } from './host-manager'
import { ConnectionInstance, SSHConnectionOptions } from '../shared/types'

export class ConnectionManager extends EventEmitter {
  private connections: Map<string, ConnectionInstance> = new Map()
  private sshClients: Map<string, Client> = new Map()
  private streams: Map<string, import('ssh2').ClientChannel> = new Map()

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
            this.emit('connection:status', { connectionId, status: 'connected' })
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

  disconnect(connectionId: string): void {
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

    const connection = this.connections.get(connectionId)
    if (connection) {
      connection.status = 'disconnected'
      connection.disconnectedAt = Date.now()
      this.connections.set(connectionId, connection)
      this.emit('connection:status', { connectionId, status: 'disconnected' })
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
      stream.setWindow(rows, cols)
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
  }
}