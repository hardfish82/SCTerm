#!/bin/bash

echo "🔧 修复 Electron 安装问题"
echo "========================"

# 设置 Electron 镜像
echo "设置 Electron 镜像..."
npm config set electron_mirror https://npmmirror.com/mirrors/electron/
npm config set electron_builder_binaries_mirror https://npmmirror.com/mirrors/electron-builder-binaries/

# 清理 node_modules
echo "清理 node_modules..."
rm -rf node_modules package-lock.json

# 重新安装依赖
echo "重新安装依赖..."
npm install

# 验证安装
echo "验证 Electron 安装..."
if npx electron --version > /dev/null 2>&1; then
    echo "✅ Electron 安装成功!"
    echo "版本: $(npx electron --version)"
else
    echo "❌ Electron 安装失败"
    echo "尝试手动安装..."
    npm install electron@latest --save-dev
fi

echo ""
echo "🚀 现在可以尝试启动:"
echo "npm run dev"