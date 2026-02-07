## MODIFIED Requirements
### Requirement: SSH Connection Management
系统 MUST 管理 SSH 连接，包括建立、维护和关闭连接，并为已建立的连接提供 SFTP 功能。

#### Scenario: Successful SSH connection establishment
- **WHEN** 用户请求连接到有效的 SSH 主机
- **THEN** 建立 SSH 连接并更新连接状态为 "connected"
- **AND** 连接管理器应维护连接的生命周期
- **AND** 系统应为该连接建立 SFTP 会话（如果用户启用文件管理功能）

#### Scenario: SSH connection failure
- **WHEN** 用户尝试连接到无效的 SSH 主机
- **THEN** 连接应失败，状态更新为 "error"
- **AND** 应向用户显示适当的错误消息

#### Scenario: SSH connection disconnection
- **WHEN** 用户关闭连接或连接意外断开
- **THEN** 连接应被正确清理，资源被释放
- **AND** 关联的 SFTP 会话也应被清理

### Requirement: Connection State Management
系统 MUST 维护每个连接的详细状态信息，包括 SFTP 会话状态。

#### Scenario: Monitoring connection health
- **WHEN** 连接处于活动状态
- **THEN** 系统应定期检查连接健康状况
- **AND** 自动处理断开连接的情况
- **AND** 监测 SFTP 会话的可用性

### Requirement: Resource Monitoring
系统 MUST 能够监控远程服务器的资源使用情况。

#### Scenario: Resource metrics collection
- **WHEN** 连接处于活动状态
- **THEN** 系统应定期收集 CPU、内存、磁盘和网络使用情况
- **AND** 将资源指标提供给 UI 显示

### Requirement: Terminal Session Management
系统 MUST 为每个连接提供终端会话管理。

#### Scenario: Terminal session creation
- **WHEN** SSH 连接成功建立
- **THEN** 系统应创建终端会话
- **AND** 允许用户在终端中执行命令

#### Scenario: Terminal session termination
- **WHEN** 连接关闭
- **THEN** 终端会话应被正确终止
- **AND** 所有相关资源应被清理

### Requirement: Multiple Connection Management
系统 MUST 支持同时管理多个 SSH 连接。

#### Scenario: Concurrent connections
- **WHEN** 用户打开多个连接
- **THEN** 系统应独立管理每个连接
- **AND** 保持连接之间的隔离性
- **AND** 为每个连接维护独立的 SFTP 会话

#### Scenario: Connection switching
- **WHEN** 用户在多个活动连接之间切换
- **THEN** 系统应正确管理焦点连接
- **AND** 维护每个连接的状态
- **AND** 文件管理器应自动切换到当前活动连接的上下文
