# SCTerm - SSH Terminal Manager

SCTerm 是一个现代化的 SSH 终端管理工具，基于 Electron + React + TypeScript + xterm.js + ssh2 构建。

## 功能特性

### 核心功能
- ✅ SSH 连接管理（密码/密钥认证）
- ✅ 主机配置管理
- ✅ 多连接并行管理
- ✅ 终端仿真（xterm.js）
- ✅ 复制粘贴支持
- ✅ 连接状态监控

### 用户界面
- ✅ 主机管理界面
- ✅ 连接管理界面
- ✅ 终端界面
- ✅ 响应式布局
- ✅ 暗色主题

### 技术特性
- ✅ Electron 主进程/渲染进程分离
- ✅ TypeScript 类型安全
- ✅ React 组件化 UI
- ✅ Tailwind CSS 样式
- ✅ IPC 进程间通信
- ✅ 配置持久化存储

## 快速开始

### 环境要求
- Node.js 18+
- npm 或 yarn

### 安装依赖
```bash
npm install
```

### 开发模式
```bash
npm run dev
```

### 构建应用
```bash
npm run build
```

### 代码检查
```bash
npm run lint
npm run typecheck
```

### 运行测试
```bash
npm test
```

## 项目结构

```
src/
├── main/                 # Electron 主进程
│   ├── index.ts         # 主进程入口
│   ├── host-manager.ts  # 主机管理
│   ├── connection-manager.ts # 连接管理
│   └── config-manager.ts # 配置管理
├── preload/             # 预加载脚本
│   └── index.ts        # IPC 桥接
├── renderer/           # 渲染进程
│   ├── src/
│   │   ├── components/ # React 组件
│   │   ├── App.tsx    # 主应用组件
│   │   └── main.tsx   # 渲染进程入口
│   └── index.html     # HTML 模板
└── shared/            # 共享类型定义
    └── types.ts      # TypeScript 类型
```

## 使用指南

### 1. 添加主机
1. 点击 "Hosts" 标签页
2. 点击 "Add Host" 按钮
3. 填写主机信息（名称、地址、端口、用户名等）
4. 选择认证方式（密码或 SSH 密钥）
5. 点击 "Create Host"

### 2. 建立连接
1. 在主机列表中点击 "Connect" 按钮
2. 切换到 "Connections" 标签页查看连接状态
3. 点击 "Open Terminal" 进入终端界面

### 3. 使用终端
- 输入命令直接与远程服务器交互
- 支持复制粘贴（Ctrl+C/Ctrl+V）
- 支持终端清屏（Ctrl+K）
- 支持终端搜索（Ctrl+F）

## 开发指南

### 添加新功能
1. 在 `src/shared/types.ts` 中定义类型
2. 在 `src/main/` 中实现主进程逻辑
3. 在 `src/preload/index.ts` 中暴露 IPC API
4. 在 `src/renderer/src/components/` 中创建 UI 组件
5. 在 `src/renderer/src/App.tsx` 中集成组件

### 代码规范
- 使用 TypeScript 严格模式
- 遵循 ESLint 规则
- 使用 Prettier 格式化
- 编写单元测试

## 技术栈

- **前端框架**: React 18 + TypeScript
- **UI 样式**: Tailwind CSS
- **终端仿真**: xterm.js 5.x
- **SSH 客户端**: ssh2 (Node.js)
- **桌面框架**: Electron 28
- **构建工具**: electron-vite
- **状态管理**: React Hooks
- **配置存储**: electron-store
- **测试框架**: Jest + React Testing Library

## 许可证

MIT License