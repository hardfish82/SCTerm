#!/bin/bash

echo "Installing SCTerm dependencies..."

# 安装核心依赖
echo "Installing core dependencies..."
npm install --save-dev @vitejs/plugin-react @electron-toolkit/preload @electron-toolkit/tsconfig @electron-toolkit/utils

# 安装开发依赖
echo "Installing development dependencies..."
npm install --save-dev electron-vite electron-builder

# 安装运行时依赖
echo "Installing runtime dependencies..."
npm install @xterm/xterm @xterm/addon-fit @xterm/addon-search @xterm/addon-web-links ssh2 uuid electron-store

# 安装React相关
echo "Installing React dependencies..."
npm install react react-dom

# 安装TypeScript相关
echo "Installing TypeScript dependencies..."
npm install --save-dev typescript @types/node @types/react @types/react-dom

# 安装测试相关
echo "Installing testing dependencies..."
npm install --save-dev jest ts-jest @testing-library/react @testing-library/jest-dom @testing-library/user-event

# 安装代码质量工具
echo "Installing code quality tools..."
npm install --save-dev eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser eslint-plugin-react eslint-plugin-react-hooks prettier

# 安装样式工具
echo "Installing styling tools..."
npm install --save-dev tailwindcss autoprefixer postcss

echo "Dependencies installation complete!"
echo ""
echo "To start development:"
echo "  npm run dev"
echo ""
echo "To build the app:"
echo "  npm run build"