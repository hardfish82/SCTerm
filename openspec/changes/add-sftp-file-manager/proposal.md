# Change: Add SFTP File Manager to Sidebar

## Why
目前 SCTerm 只提供终端连接功能，但用户经常需要在本地和远程服务器之间传输文件。通过 SSH 连接执行文件传输命令（如 scp 或 rsync）比较麻烦，且缺乏直观的界面。添加 SFTP 文件管理功能可以让用户在已有的 SSH 连接基础上，通过右侧边栏直接管理远程文件，提高工作效率。

## What Changes
- **集成 SFTP 功能**：在现有的 SSH 连接基础上添加 SFTP 协议支持
- **侧边栏文件管理器**：在右侧边栏添加文件管理标签页，与主机管理并列
- **基本文件操作**：
  - 上传文件到远程服务器
  - 从远程服务器下载文件
  - 浏览远程文件系统
  - 删除远程文件
  - 重命名远程文件
  - 创建远程目录
- **简洁的用户体验**：通过简单的界面实现文件传输，无需复杂的传输队列管理
- **进度显示**：显示文件传输进度和状态

## Impact
- **新增的规格**：`file-transfer` 能力规格
- **修改的规格**：`connection-manager` 能力规格（添加 SFTP 支持）
- **新增的代码文件**：
  - `src/renderer/src/components/FileManager.tsx` - 文件管理器组件
  - `src/shared/types.ts` - 添加文件传输相关类型定义
- **修改的代码文件**：
  - `src/main/connection-manager.ts` - 添加 SFTP 支持
  - `src/preload/index.ts` - 添加 SFTP IPC 接口
  - `src/renderer/src/components/MergedLayout.tsx` - 在侧边栏添加文件管理标签页
