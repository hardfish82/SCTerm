# SCTerm 开发指南

## 开发环境设置

### 1. 安装依赖
```bash
npm install
```

### 2. 开发模式
```bash
npm run dev
```

### 3. 代码质量检查
```bash
npm run lint      # ESLint 检查
npm run typecheck # TypeScript 类型检查
```

### 4. 运行测试
```bash
npm test          # 运行所有测试
npm run test:watch # 监视模式运行测试
```

### 5. 构建应用
```bash
npm run build     # 构建应用
npm run preview   # 预览构建结果
```

## 项目架构

### 进程模型
```
Electron 应用
├── 主进程 (main process)
│   ├── 窗口管理
│   ├── SSH 连接管理
│   ├── 系统集成
│   └── IPC 服务器
│
└── 渲染进程 (renderer process)
    ├── React 应用
    ├── xterm.js 终端
    ├── UI 组件
    └── 用户交互处理
```

### 数据流架构
1. **用户输入**: 键盘/鼠标 → xterm.js → IPC → SSH 连接
2. **服务器输出**: SSH 连接 → IPC → xterm.js → 屏幕显示
3. **配置数据**: 本地存储 ↔ UI 配置 ↔ SSH 管理器

## 核心模块

### 1. 主机管理模块 (`src/main/host-manager.ts`)
- 管理 SSH 主机配置
- 支持密码和密钥认证
- 配置持久化存储
- 主机分组和标签

### 2. 连接管理模块 (`src/main/connection-manager.ts`)
- SSH 连接生命周期管理
- 断线自动重连
- 连接状态监控
- 多连接并行管理

### 3. 配置管理模块 (`src/main/config-manager.ts`)
- 应用配置持久化
- 终端主题管理
- 快捷键配置
- 数据加密存储

### 4. 终端渲染模块 (`src/renderer/src/components/TerminalView.tsx`)
- xterm.js 集成
- 终端主题支持
- 复制粘贴功能
- 响应式布局

## 添加新功能

### 步骤 1: 定义类型
在 `src/shared/types.ts` 中添加类型定义：
```typescript
export interface NewFeature {
  id: string
  name: string
  // ... 其他字段
}
```

### 步骤 2: 实现主进程逻辑
在 `src/main/` 中创建新模块：
```typescript
export class NewFeatureManager {
  // 实现业务逻辑
}
```

### 步骤 3: 暴露 IPC API
在 `src/preload/index.ts` 中添加：
```typescript
newFeatureAction: (data: any) => ipcRenderer.invoke('new-feature:action', data)
```

### 步骤 4: 创建 UI 组件
在 `src/renderer/src/components/` 中创建 React 组件：
```tsx
export function NewFeatureComponent() {
  // UI 实现
}
```

### 步骤 5: 集成到应用
在 `src/renderer/src/App.tsx` 中集成新组件。

## 代码规范

### TypeScript 规范
- 使用严格模式 (`strict: true`)
- 避免使用 `any` 类型
- 为函数添加返回类型注解
- 使用接口定义数据结构

### React 规范
- 使用函数组件和 Hooks
- 组件使用 PascalCase 命名
- Props 使用 TypeScript 接口定义
- 避免在组件中直接操作 DOM

### 样式规范
- 使用 Tailwind CSS 实用类
- 避免内联样式
- 自定义样式放在 `index.css` 中
- 遵循 BEM 命名约定（如需要自定义 CSS）

### 测试规范
- 为每个模块编写单元测试
- 测试覆盖率目标 ≥ 80%
- 使用 React Testing Library 测试组件
- 模拟外部依赖

## 调试技巧

### 主进程调试
```bash
# 启用主进程调试
npm run dev -- --inspect
```

### 渲染进程调试
- 打开 Chrome DevTools (Ctrl+Shift+I)
- 使用 React DevTools 扩展
- 查看 Console 和 Network 面板

### IPC 通信调试
- 在主进程中添加日志：
```typescript
console.log('IPC Event:', event, args)
```
- 在渲染进程中监听 IPC 事件

## 性能优化

### 终端性能
- 限制终端滚动缓冲区大小
- 使用虚拟滚动（如需处理大量输出）
- 避免频繁的终端重绘

### 内存管理
- 及时清理断开连接的资源
- 使用 WeakMap 存储临时数据
- 监控内存使用情况

### 渲染优化
- 使用 React.memo 避免不必要的重渲染
- 使用 useCallback 和 useMemo 缓存计算结果
- 实现虚拟列表（如需显示大量数据）

## 安全最佳实践

### 数据安全
- 使用 electron-store 的加密功能存储敏感数据
- 及时清理内存中的密码和密钥
- 验证 SSH 主机指纹

### 代码安全
- 启用上下文隔离
- 禁用 Node.js 集成在渲染进程中
- 验证 IPC 消息格式
- 使用 CSP 策略

### 网络安全
- 验证 SSH 证书
- 支持 TLS/SSL 连接
- 防止中间人攻击

## 发布流程

### 1. 版本管理
```bash
# 更新版本号
npm version patch  # 修复 bug
npm version minor  # 新增功能
npm version major  # 重大变更
```

### 2. 构建发布版本
```bash
npm run build
```

### 3. 代码签名（可选）
- macOS: 使用开发者证书
- Windows: 使用代码签名证书
- Linux: 使用 GPG 签名

### 4. 发布到 GitHub Releases
```bash
# 使用 electron-builder 发布
npm run publish
```

## 故障排除

### 常见问题

#### SSH 连接失败
1. 检查网络连接
2. 验证主机配置
3. 检查防火墙设置
4. 查看错误日志

#### 终端显示异常
1. 检查终端主题配置
2. 验证字体设置
3. 检查 xterm.js 版本兼容性

#### 应用崩溃
1. 查看崩溃日志
2. 检查内存使用情况
3. 验证依赖版本兼容性

### 获取帮助
- 查看项目 README
- 检查现有 Issues
- 提交新的 Issue
- 查阅相关文档

## 贡献指南

### 提交代码
1. Fork 项目仓库
2. 创建功能分支
3. 编写代码和测试
4. 提交 Pull Request

### 代码审查
- 确保代码符合规范
- 添加适当的测试
- 更新相关文档
- 解决审查意见

### 发布流程
- 主分支保护
- 自动化测试
- 版本标签
- 发布说明