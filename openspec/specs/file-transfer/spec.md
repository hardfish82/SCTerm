# File Transfer

## Purpose
为已建立的 SSH 连接提供 SFTP 文件管理功能，允许用户在本地和远程服务器之间传输文件。

## Requirements

### Requirement: SFTP Integration
系统必须为 SSH 连接提供 SFTP 协议支持。

#### Scenario: SFTP session establishment
- **WHEN** SSH 连接成功建立
- **THEN** 系统应建立 SFTP 会话
- **AND** SFTP 会话应在 SSH 连接的生命周期内保持活动

#### Scenario: SFTP session cleanup
- **WHEN** SSH 连接关闭
- **THEN** 关联的 SFTP 会话应被正确清理
- **AND** 所有 SFTP 资源应被释放

### Requirement: Remote File System Navigation
系统必须允许用户浏览远程服务器的文件系统。

#### Scenario: Directory listing
- **WHEN** 用户请求列出远程目录的内容
- **THEN** 系统应返回文件和目录的列表，包括名称、大小、类型、权限和修改时间

#### Scenario: Directory navigation
- **WHEN** 用户点击目录或使用面包屑导航
- **THEN** 系统应切换到新目录并显示其内容

#### Scenario: Parent directory navigation
- **WHEN** 用户请求返回到父目录
- **THEN** 系统应切换到父目录并显示其内容

### Requirement: File Upload
系统必须允许用户上传文件到远程服务器。

#### Scenario: Single file upload
- **WHEN** 用户选择本地文件上传到当前远程目录
- **THEN** 系统应传输文件到远程服务器
- **AND** 显示传输进度和状态
- **AND** 上传完成后刷新远程文件列表

#### Scenario: Multiple file upload
- **WHEN** 用户选择多个本地文件上传
- **THEN** 系统应依次传输所有文件
- **AND** 为每个文件显示传输进度

#### Scenario: Drag and drop upload
- **WHEN** 用户将本地文件拖放到文件管理器区域
- **THEN** 系统应自动开始上传文件
- **AND** 显示传输进度

### Requirement: File Download
系统必须允许用户从远程服务器下载文件。

#### Scenario: Single file download
- **WHEN** 用户选择远程文件下载到本地
- **THEN** 系统应传输文件到本地计算机
- **AND** 显示传输进度和状态
- **AND** 允许用户选择本地保存位置

#### Scenario: Multiple file download
- **WHEN** 用户选择多个远程文件下载
- **THEN** 系统应依次传输所有文件
- **AND** 为每个文件显示传输进度

### Requirement: File Operations
系统必须允许用户对远程文件执行基本操作。

#### Scenario: File deletion
- **WHEN** 用户选择远程文件并请求删除
- **THEN** 系统应显示确认对话框
- **AND** 确认后删除文件
- **AND** 刷新文件列表

#### Scenario: File renaming
- **WHEN** 用户选择远程文件并请求重命名
- **THEN** 系统应显示重命名对话框
- **AND** 允许用户输入新名称
- **AND** 重命名后刷新文件列表

#### Scenario: Directory creation
- **WHEN** 用户请求在当前远程目录中创建新目录
- **THEN** 系统应显示创建目录对话框
- **AND** 允许用户输入目录名称
- **AND** 创建后刷新文件列表

### Requirement: File Information Display
系统必须显示远程文件的详细信息。

#### Scenario: File properties viewing
- **WHEN** 用户选择远程文件
- **THEN** 系统应显示文件属性，包括大小、类型、权限、所有者和修改时间

### Requirement: Transfer Status Management
系统必须管理文件传输的状态和进度。

#### Scenario: Transfer progress display
- **WHEN** 文件传输正在进行中
- **THEN** 系统应显示传输进度、速度和剩余时间估计

#### Scenario: Transfer cancellation
- **WHEN** 用户取消正在进行的文件传输
- **THEN** 系统应立即停止传输
- **AND** 清理临时文件
- **AND** 更新传输状态为 "cancelled"

#### Scenario: Transfer error handling
- **WHEN** 文件传输过程中发生错误
- **THEN** 系统应停止传输
- **AND** 向用户显示适当的错误消息
- **AND** 允许用户重试或取消

### Requirement: User Interface Integration
系统必须将文件管理器集成到应用程序的侧边栏中。

#### Scenario: File manager sidebar toggle
- **WHEN** 用户点击"文件管理"按钮
- **THEN** 文件管理器侧边栏应打开或关闭
- **AND** 仅当有活动 SSH 连接时才启用文件管理器

#### Scenario: Connection state dependency
- **WHEN** 没有活动 SSH 连接
- **THEN** 文件管理器应禁用或显示"无活动连接"消息
- **AND** 文件操作按钮应禁用

#### Scenario: Active connection context
- **WHEN** 用户在多个活动连接之间切换
- **THEN** 文件管理器应自动切换到当前活动连接的上下文
- **AND** 显示该连接的远程文件系统