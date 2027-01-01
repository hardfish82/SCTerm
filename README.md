# SCTerm

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)

**SCTerm** 是一款轻量、现代、无广告的跨平台 SSH 终端管理工具，基于 Electron + React + TypeScript + xterm.js + ssh2 构建，兼顾极简高颜值与日常运维效率。

## 核心特性

- **极简多标签终端**：支持多主机并行连接、页签自适应压缩、拖拽调整页签顺序、一键复制页签（同主机新开会话）、断线快速重连。
- **主机管理**：
  - 支持密码与 SSH 私钥认证（支持直接从本地导入私钥文件）。
  - 支持**一键复制主机配置**、**置顶**、**拖拽自定义排序**，以及按默认 / 最近访问 / 名称 / 创建时间多维排序。
  - 支持分组筛选、内联标签管理与按需展开的快速搜索。
- **内置 SFTP 文件管理**：
  - 随终端当前目录单向同步，支持上传、下载（带实时进度条且不阻塞终端操作）、新建文件夹、重命名、删除、隐藏文件切换及表头排序。
- **实时资源监控**：
  - 底部状态栏实时展示远程主机的 CPU、内存、磁盘（兼容 Linux 与 macOS APFS 容器真实容量）及网络上下行速率，窗口失焦自动暂停以降低能耗。
- **高效终端检索**：
  - `Cmd/Ctrl + F`：终端输出内容搜索。
  - `Cmd/Ctrl + S`：远程 Shell 历史命令快速检索并执行（兼容 bash / zsh）。
- **多主题与双语界面**：
  - 内置 16 套精致终端配色（默认深空科技风），支持中英文界面即时切换与配置导入/导出。
- **本地加密存储**：
  - 通过 Electron `safeStorage` 接入系统密钥链（macOS Keychain / Windows DPAPI）动态生成并保护本机配置加密密钥。

## 快捷键

| 快捷键 | 功能 |
| --- | --- |
| `Cmd/Ctrl + H` | 打开 / 收起主机管理 |
| `Cmd/Ctrl + ,` | 打开设置面板 |
| `Cmd/Ctrl + F` | 搜索终端输出内容 |
| `Cmd/Ctrl + S` | 搜索远程历史命令 |
| `Cmd/Ctrl + R` | 重新连接当前标签页 |
| `Cmd/Ctrl + Tab` / `Shift + Tab` | 切换上/下一个终端标签页 |

## 开发与构建

```bash
# 安装依赖
npm install

# 开发模式
npm run dev

# 类型检查与单元测试
npm run typecheck
npm test

# 构建并打包 macOS (arm64 / x64)
npm run pack
```

## macOS 首次安装说明

由于当前发布包未经过 Apple 官方公证签名，首次从 `.dmg` 拖入「应用程序」后若提示「应用已损坏」，可在终端执行以下命令解除隔离属性：

```bash
sudo xattr -cr /Applications/SCTerm.app
```

## 开源协议

本项目基于 **GNU Affero General Public License v3.0 (AGPL-3.0)** 开源，详见 [LICENSE](./LICENSE)。
