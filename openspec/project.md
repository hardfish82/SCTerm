# Project Context

## Purpose
SCTerm 是一个现代化的 SSH 终端管理工具，旨在提供便捷的远程服务器管理体验。项目的主要目标是：
1. 简化 SSH 连接管理，支持密码和密钥认证
2. 提供多连接并行管理能力
3. 实时监控远程服务器资源使用情况
4. 提供响应式、用户友好的界面

## Tech Stack
- **前端**: React 18 + TypeScript + xterm.js
- **UI 样式**: Tailwind CSS
- **桌面框架**: Electron 28 + Node.js
- **构建工具**: electron-vite + TypeScript
- **SSH 客户端**: ssh2 (Node.js)
- **配置存储**: electron-store
- **测试框架**: Jest + React Testing Library
- **代码质量**: ESLint + Prettier + TypeScript 严格模式

## Project Conventions

### Code Style
- **语言**: TypeScript 严格模式
- **格式化**: Prettier 配置（不使用分号，单引号，printWidth: 100）
- **命名规范**:
  - 变量/函数: camelCase
  - 类/接口: PascalCase
  - 常量: UPPER_SNAKE_CASE
  - 文件: kebab-case.tsx/.ts
- **类型定义**: 所有接口和类型在 `src/shared/types.ts` 中定义
- **React 组件**: 函数组件 + TypeScript 类型注解
- **错误处理**: 使用 try-catch 捕获异步错误，console.error 记录错误

### Architecture Patterns
- **主进程/渲染进程分离**: Electron IPC 通信
- **事件驱动**: EventEmitter 用于组件间通信
- **单职责管理器**:
  - `HostManager`: 主机配置管理
  - `ConnectionManager`: SSH 连接管理
  - `ConfigManager`: 应用配置管理
- **类型安全**: IPC 通道通过 TypeScript 接口定义
- **组件化**: React 组件按功能划分，位于 `src/renderer/src/components/`

### Testing Strategy
- **单元测试**: Jest 测试主要逻辑功能
- **组件测试**: React Testing Library 测试 UI 组件
- **集成测试**: 暂无，计划添加
- **测试位置**: `src/**/__tests__/` 目录
- **覆盖率目标**: 80%+ 核心逻辑覆盖率

### Git Workflow
- **分支策略**: 
  - `main`: 生产代码
  - `feature/*`: 新功能开发
  - `bugfix/*`: 缺陷修复
  - `hotfix/*`: 紧急修复
- **提交规范**: 
  - feat: 新功能
  - fix: 缺陷修复
  - docs: 文档更新
  - style: 代码格式化
  - refactor: 代码重构
  - test: 测试相关
  - chore: 构建/配置更新
- **变更管理**: 使用 OpenSpec 进行规范驱动的开发

## Domain Context
- **SSH 协议**: SSH2 库实现，支持密码和私钥认证
- **终端仿真**: xterm.js 5.x 提供 Web 终端功能
- **文件传输**: 目前支持通过 SSH 执行命令进行文件管理
- **多连接**: 支持同时管理多个 SSH 连接
- **资源监控**: 通过 SSH 命令获取远程服务器资源使用情况

## Important Constraints
1. **安全约束**: 私钥和密码存储需加密（使用 electron-store）
2. **性能约束**: 后台资源监控需优化，避免高耗电
3. **兼容性**: 支持 Windows、macOS 和 Linux
4. **包大小**: 控制 Electron 应用体积，优化打包配置
5. **依赖管理**: 保持依赖更新，避免安全漏洞

## External Dependencies
- **SSH 服务**: 依赖远程服务器的 SSH 服务正常运行
- **Electron 更新**: 支持自动更新机制（配置中）
- **图标资源**: 多平台图标文件 (icon.icns, icon.ico, icon.png)
- **打包服务**: electron-builder 用于应用打包