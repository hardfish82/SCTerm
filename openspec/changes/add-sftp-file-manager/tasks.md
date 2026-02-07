## 1. 类型定义和接口
- [x] 1.1 在 `src/shared/types.ts` 中添加文件传输相关类型定义
  - [x] 文件条目类型：FileEntry (name, size, type, permissions, modifiedTime)
  - [x] 传输状态类型：TransferStatus (pending, uploading, downloading, success, error, cancelled)
  - [x] 传输任务类型：TransferTask (id, fileName, size, progress, status, speed, startTime)
  - [x] SFTP 配置接口

## 2. ConnectionManager 集成 SFTP 支持
- [x] 2.1 在 `src/main/connection-manager.ts` 中添加 SFTP 功能
  - [x] 添加 `sftpClient` 属性到 ConnectionInstance
  - [x] 实现 `setupSFTP` 方法建立 SFTP 连接
  - [x] 实现 `closeSFTP` 方法关闭 SFTP 连接
- [x] 2.2 实现基本文件操作
  - [x] `listDirectory` - 列出远程目录内容
  - [x] `uploadFile` - 上传文件到远程服务器
  - [x] `downloadFile` - 从远程服务器下载文件
  - [x] `deleteFile` - 删除远程文件
  - [x] `renameFile` - 重命名远程文件
  - [x] `createDirectory` - 创建远程目录

## 3. IPC 通信层
- [x] 3.1 在 `src/preload/index.ts` 中添加 SFTP 相关 IPC 接口
  - [x] `sftp:list` - 列出远程目录
  - [x] `sftp:upload` - 上传文件
  - [x] `sftp:download` - 下载文件
  - [x] `sftp:delete` - 删除文件
  - [x] `sftp:rename` - 重命名文件
  - [x] `sftp:mkdir` - 创建目录
  - [x] `sftp:getStats` - 获取文件状态
  - [x] `sftp:has` - 检查是否支持SFTP
- [x] 3.2 在 `src/main/index.ts` 的 `setupIPCHandlers` 中添加 SFTP 处理器

## 4. 文件管理器组件开发
- [x] 4.1 创建 `src/renderer/src/components/FileManager.tsx` 组件
  - [x] 4.1.1 实现文件浏览器界面
  - [x] 4.1.2 实现当前路径显示和导航（面包屑）
  - [x] 4.1.3 实现文件列表显示（图标、名称、大小、修改时间）
  - [x] 4.1.4 实现文件选择（单选和多选）
  - [x] 4.1.5 实现操作按钮（上传、下载、删除、重命名、新建文件夹）
  - [x] 4.1.6 实现文件上传对话框（拖放支持）
  - [x] 4.1.7 实现传输进度显示
- [ ] 4.2 创建 `src/renderer/src/components/FileUploadDialog.tsx` 组件（可选）
  - [ ] 4.2.1 实现文件选择对话框
  - [ ] 4.2.2 实现多文件选择

## 5. 界面集成到侧边栏
- [ ] 5.1 修改 `src/renderer/src/components/MergedLayout.tsx`
  - [ ] 5.1.1 在头部导航添加"文件管理"按钮
  - [ ] 5.1.2 添加 `isFileManagerOpen` 状态管理
  - [ ] 5.1.3 在右侧边栏添加文件管理器显示逻辑
  - [ ] 5.1.4 集成文件管理器组件
- [ ] 5.2 添加键盘快捷键
  - [ ] 5.2.1 添加切换文件管理器的快捷键（如 Ctrl/Cmd + F）

## 6. 样式和用户体验优化
- [ ] 6.1 设计文件管理器样式（Tailwind CSS）
  - [ ] 6.1.1 文件列表样式（表格或卡片布局）
  - [ ] 6.1.2 操作按钮样式
  - [ ] 6.1.3 面包屑导航样式
  - [ ] 6.1.4 进度条样式
- [ ] 6.2 优化加载状态和错误提示
- [ ] 6.3 添加拖放文件上传支持
- [ ] 6.4 添加键盘快捷键支持（选择、导航、操作）

## 7. 错误处理和状态管理
- [ ] 7.1 添加连接状态检查（仅在有活动连接时启用文件管理器）
- [ ] 7.2 添加传输错误处理和重试机制
- [ ] 7.3 添加取消传输功能
- [ ] 7.4 添加文件大小限制检查

## 8. 测试
- [ ] 8.1 编写 `src/main/connection-manager.test.ts` 添加 SFTP 相关测试
- [ ] 8.2 编写 `src/renderer/src/components/FileManager.test.tsx` 组件测试
- [ ] 8.3 测试端到端文件传输功能

## 9. 文档和清理
- [ ] 9.1 更新 README.md 文档，添加文件管理功能说明
- [ ] 9.2 添加代码注释和 API 文档
- [ ] 9.3 清理未使用的代码和依赖