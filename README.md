# SCTerm 安装说明

## macOS 安全限制说明

由于 SCTerm 未经过 Apple 官方签名认证，下载后首次打开时 macOS 可能会提示"应用已损坏"。

这是 macOS Gatekeeper 安全机制的正常行为，并非应用本身存在问题。

## 解决方法

在终端运行以下命令即可正常启动：

```bash
sudo xattr -cr /Applications/SCTerm.app
```

执行后，输入你的电脑密码（输入时不会显示字符），按回车即可。

## 安装步骤

1. 双击打开 `.dmg` 文件
2. 将 `SCTerm.app` 拖入「应用程序」文件夹
3. 打开「应用程序」，右键点击 SCTerm，选择「打开」
4. 在弹出的提示框中点击「打开」
5. 如果仍提示损坏，请运行上述 sudo 命令

---

如有问题，请提交 Issue 反馈。
