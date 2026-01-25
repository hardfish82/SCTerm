import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

console.log('🔧 修复 ES Module 导入问题')
console.log('==========================\n')

// 需要修复的文件列表
const filesToFix = [
  'src/main/index.ts',
  'src/main/host-manager.ts',
  'src/main/connection-manager.ts',
  'src/main/config-manager.ts',
  'src/preload/index.ts'
]

// 修复规则：将相对路径导入添加 .js 扩展名
const fixImportStatements = (content) => {
  // 修复相对路径导入（不包括 node_modules 导入）
  return content.replace(
    /from\s+['"](\.\.?\/[^'"]+)(?<!\.(js|ts|tsx|jsx))['"]/g,
    (match, importPath) => {
      // 跳过 node_modules 导入
      if (importPath.startsWith('../node_modules') || importPath.startsWith('./node_modules')) {
        return match
      }
      // 添加 .js 扩展名
      return `from '${importPath}.js'`
    }
  )
}

let fixedCount = 0

filesToFix.forEach(file => {
  const filePath = path.join(__dirname, file)
  
  if (fs.existsSync(filePath)) {
    console.log(`处理: ${file}`)
    
    try {
      let content = fs.readFileSync(filePath, 'utf8')
      const originalContent = content
      
      // 修复导入语句
      content = fixImportStatements(content)
      
      if (content !== originalContent) {
        fs.writeFileSync(filePath, content, 'utf8')
        console.log(`✅ 已修复: ${file}`)
        fixedCount++
      } else {
        console.log(`⏭️  无需修改: ${file}`)
      }
    } catch (error) {
      console.log(`❌ 处理失败: ${file}`, error.message)
    }
  } else {
    console.log(`❌ 文件不存在: ${file}`)
  }
})

console.log(`\n🎯 修复完成: ${fixedCount}/${filesToFix.length} 个文件已更新`)

// 创建 package.json 备份
const packageJsonPath = path.join(__dirname, 'package.json')
try {
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
  
  // 确保有 type: "module"
  if (!packageJson.type) {
    packageJson.type = 'module'
    fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2), 'utf8')
    console.log('✅ 已添加 "type": "module" 到 package.json')
  }
} catch (error) {
  console.log('❌ 无法更新 package.json:', error.message)
}

console.log('\n📋 下一步:')
console.log('1. 重新构建项目: npm run build')
console.log('2. 启动开发服务器: npm run dev')
console.log('3. 如果还有问题，检查 electron-store 版本兼容性')

console.log('\n💡 提示:')
console.log('• electron-store 从 v8+ 开始是纯 ES Module')
console.log('• 确保所有相对路径导入都添加了 .js 扩展名')
console.log('• 主进程代码现在使用 ES Module 语法')