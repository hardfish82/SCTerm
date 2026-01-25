import React, { useState, useEffect } from 'react'
import { TerminalConfig, TerminalTheme, AppConfig, ShortcutConfig } from '../../../shared/types'
import { ShortcutManager } from './ShortcutManager'

interface SettingsPanelProps {
  terminalConfig: TerminalConfig
  shortcuts: ShortcutConfig[]
  appConfig: AppConfig
  onUpdateTerminalConfig: (config: Partial<TerminalConfig>) => void
  onUpdateShortcuts: (shortcuts: ShortcutConfig[]) => void
  onUpdateAppConfig: (config: Partial<AppConfig>) => void
}

const THEMES: TerminalTheme[] = [
  {
    name: 'Default',
    foreground: '#ffffff',
    background: '#1e1e1e',
    cursor: '#ffffff',
    selection: '#264f78',
    black: '#000000',
    red: '#cd3131',
    green: '#0dbc79',
    yellow: '#e5e510',
    blue: '#2472c8',
    magenta: '#bc3fbc',
    cyan: '#11a8cd',
    white: '#e5e5e5',
    brightBlack: '#666666',
    brightRed: '#f14c4c',
    brightGreen: '#23d18b',
    brightYellow: '#f5f543',
    brightBlue: '#3b8eea',
    brightMagenta: '#d670d6',
    brightCyan: '#29b8db',
    brightWhite: '#ffffff'
  },
  {
    name: 'Solarized Dark',
    foreground: '#839496',
    background: '#002b36',
    cursor: '#839496',
    selection: '#073642',
    black: '#073642',
    red: '#dc322f',
    green: '#859900',
    yellow: '#b58900',
    blue: '#268bd2',
    magenta: '#d33682',
    cyan: '#2aa198',
    white: '#eee8d5',
    brightBlack: '#002b36',
    brightRed: '#cb4b16',
    brightGreen: '#586e75',
    brightYellow: '#657b83',
    brightBlue: '#839496',
    brightMagenta: '#6c71c4',
    brightCyan: '#93a1a1',
    brightWhite: '#fdf6e3'
  },
  {
    name: 'Solarized Light',
    foreground: '#657b83',
    background: '#fdf6e3',
    cursor: '#657b83',
    selection: '#eee8d5',
    black: '#073642',
    red: '#dc322f',
    green: '#859900',
    yellow: '#b58900',
    blue: '#268bd2',
    magenta: '#d33682',
    cyan: '#2aa198',
    white: '#eee8d5',
    brightBlack: '#002b36',
    brightRed: '#cb4b16',
    brightGreen: '#586e75',
    brightYellow: '#657b83',
    brightBlue: '#839496',
    brightMagenta: '#6c71c4',
    brightCyan: '#93a1a1',
    brightWhite: '#fdf6e3'
  },
  {
    name: 'One Dark',
    foreground: '#abb2bf',
    background: '#282c34',
    cursor: '#528bff',
    selection: '#3e4451',
    black: '#282c34',
    red: '#e06c75',
    green: '#98c379',
    yellow: '#e5c07b',
    blue: '#61afef',
    magenta: '#c678dd',
    cyan: '#56b6c2',
    white: '#dcdfe4',
    brightBlack: '#5c6370',
    brightRed: '#e86671',
    brightGreen: '#89ca78',
    brightYellow: '#dcc16e',
    brightBlue: '#4fa6ed',
    brightMagenta: '#c375d0',
    brightCyan: '#48b0bd',
    brightWhite: '#e6e6e6'
  }
]

export function SettingsPanel({
  terminalConfig,
  shortcuts,
  appConfig,
  onUpdateTerminalConfig,
  onUpdateShortcuts,
  onUpdateAppConfig
}: SettingsPanelProps): React.ReactElement {
  const [activeTab, setActiveTab] = useState<'terminal' | 'shortcuts' | 'general'>('terminal')
  const [fontSize, setFontSize] = useState(terminalConfig.fontSize)
  const [fontFamily, setFontFamily] = useState(terminalConfig.fontFamily)
  const [selectedTheme, setSelectedTheme] = useState(terminalConfig.theme.name)
  const [cursorStyle, setCursorStyle] = useState(terminalConfig.cursorStyle)
  const [cursorBlink, setCursorBlink] = useState(terminalConfig.cursorBlink)
  const [scrollback, setScrollback] = useState(terminalConfig.scrollback)
  const [language, setLanguage] = useState<'zh-CN' | 'en'>(appConfig.language || 'zh-CN')

  useEffect(() => {
    setFontSize(terminalConfig.fontSize)
    setFontFamily(terminalConfig.fontFamily)
    setSelectedTheme(terminalConfig.theme.name)
    setCursorStyle(terminalConfig.cursorStyle)
    setCursorBlink(terminalConfig.cursorBlink)
    setScrollback(terminalConfig.scrollback)
  }, [terminalConfig])

  const handleSaveTerminalSettings = () => {
    const theme = THEMES.find(t => t.name === selectedTheme) || THEMES[0]
    
    onUpdateTerminalConfig({
      fontSize,
      fontFamily,
      theme,
      cursorStyle,
      cursorBlink,
      scrollback
    })
  }

  const handleLanguageChange = (newLanguage: 'zh-CN' | 'en') => {
    setLanguage(newLanguage)
    onUpdateAppConfig({ language: newLanguage })
  }

  const handleResetTerminalSettings = () => {
    const defaultTheme = THEMES[0]
    
    setFontSize(14)
    setFontFamily('Menlo, Monaco, "Courier New", monospace')
    setSelectedTheme(defaultTheme.name)
    setCursorStyle('block')
    setCursorBlink(true)
    setScrollback(10000)
    
    onUpdateTerminalConfig({
      fontSize: 14,
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      theme: defaultTheme,
      cursorStyle: 'block',
      cursorBlink: true,
      scrollback: 10000
    })
  }

  return (
    <div className="h-full flex">
      {/* Sidebar */}
      <div className="w-64 bg-gray-800 border-r border-gray-700">
         <div className="p-6">
            <h2 className="text-xl font-bold text-white mb-6">设置</h2>
           <nav className="space-y-1">
             <button
               className={`w-full text-left px-4 py-3 rounded-lg transition-colors ${
                 activeTab === 'terminal'
                   ? 'bg-primary-600 text-white'
                   : 'text-gray-400 hover:text-white hover:bg-gray-700'
               }`}
               onClick={() => setActiveTab('terminal')}
             >
                终端设置
             </button>
             <button
               className={`w-full text-left px-4 py-3 rounded-lg transition-colors ${
                 activeTab === 'shortcuts'
                   ? 'bg-primary-600 text-white'
                   : 'text-gray-400 hover:text-white hover:bg-gray-700'
               }`}
               onClick={() => setActiveTab('shortcuts')}
             >
                快捷键
             </button>
             <button
               className={`w-full text-left px-4 py-3 rounded-lg transition-colors ${
                 activeTab === 'general'
                   ? 'bg-primary-600 text-white'
                   : 'text-gray-400 hover:text-white hover:bg-gray-700'
               }`}
               onClick={() => setActiveTab('general')}
             >
                通用设置
             </button>
           </nav>
         </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'terminal' && (
          <div className="p-6">
             <div className="flex items-center justify-between mb-6">
               <div>
                  <h2 className="text-2xl font-bold text-white">终端设置</h2>
                  <p className="text-gray-400">自定义终端外观和行为</p>
               </div>
               
               <div className="flex space-x-3">
                 <button
                   className="btn btn-secondary"
                   onClick={handleResetTerminalSettings}
                 >
                    重置
                 </button>
                 <button
                   className="btn btn-primary"
                   onClick={handleSaveTerminalSettings}
                 >
                    保存
                 </button>
               </div>
             </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-6">
                 <div className="card p-6">
                    <h3 className="text-lg font-medium text-white mb-4">字体设置</h3>
                   
                   <div className="space-y-4">
                     <div>
                       <label className="block text-sm font-medium text-gray-300 mb-2">
                          字体大小
                       </label>
                       <div className="flex items-center space-x-4">
                         <input
                           type="range"
                           min="8"
                           max="32"
                           step="1"
                           value={fontSize}
                           onChange={(e) => setFontSize(parseInt(e.target.value))}
                           className="flex-1"
                         />
                         <span className="text-sm text-gray-300 w-12">{fontSize}px</span>
                       </div>
                     </div>
                     
                     <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          字体家族
                        </label>
                       <input
                         type="text"
                         className="input w-full"
                         value={fontFamily}
                         onChange={(e) => setFontFamily(e.target.value)}
                          placeholder="例如: Menlo, Monaco, 'Courier New', monospace"
                        />
                        <p className="mt-1 text-xs text-gray-500">
                          输入字体家族名称，多个字体用逗号分隔
                        </p>
                     </div>
                   </div>
                 </div>

                 <div className="card p-6">
                    <h3 className="text-lg font-medium text-white mb-4">光标设置</h3>
                   
                   <div className="space-y-4">
                     <div>
                       <label className="block text-sm font-medium text-gray-300 mb-2">
                          光标样式
                       </label>
                       <div className="grid grid-cols-3 gap-2">
                         {(['block', 'underline', 'bar'] as const).map(style => (
                           <button
                             key={style}
                             className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                               cursorStyle === style
                                 ? 'bg-primary-600 text-white'
                                 : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                             }`}
                             onClick={() => setCursorStyle(style)}
                           >
                             {style.charAt(0).toUpperCase() + style.slice(1)}
                           </button>
                         ))}
                       </div>
                     </div>
                     
                     <div className="flex items-center justify-between">
                       <div>
                         <label className="block text-sm font-medium text-gray-300">
                            光标闪烁
                          </label>
                          <p className="text-sm text-gray-500">启用光标闪烁效果</p>
                       </div>
                       <label className="relative inline-flex items-center cursor-pointer">
                         <input
                           type="checkbox"
                           className="sr-only peer"
                           checked={cursorBlink}
                           onChange={(e) => setCursorBlink(e.target.checked)}
                         />
                         <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                       </label>
                     </div>
                   </div>
                 </div>
              </div>

              {/* Right Column */}
              <div className="space-y-6">
                 <div className="card p-6">
                    <h3 className="text-lg font-medium text-white mb-4">选择主题</h3>
                   
                   <div className="space-y-4">
                     <div>
                       <label className="block text-sm font-medium text-gray-300 mb-2">
                          选择主题
                       </label>
                       <select
                         className="input w-full"
                         value={selectedTheme}
                         onChange={(e) => setSelectedTheme(e.target.value)}
                       >
                         {THEMES.map(theme => (
                           <option key={theme.name} value={theme.name}>
                             {theme.name}
                           </option>
                         ))}
                       </select>
                     </div>
                     
                     <div className="grid grid-cols-2 gap-4">
                       {THEMES.map(theme => (
                         <button
                           key={theme.name}
                           className={`p-4 rounded-lg border-2 transition-all ${
                             selectedTheme === theme.name
                               ? 'border-primary-500 bg-gray-800'
                               : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'
                           }`}
                           onClick={() => setSelectedTheme(theme.name)}
                         >
                           <div className="flex items-center space-x-3">
                             <div
                               className="w-8 h-8 rounded"
                               style={{ backgroundColor: theme.background }}
                             />
                             <span className="text-sm font-medium text-white">
                               {theme.name}
                             </span>
                           </div>
                         </button>
                       ))}
                     </div>
                   </div>
                 </div>

                 <div className="card p-6">
                    <h3 className="text-lg font-medium text-white mb-4">性能设置</h3>
                   
                   <div>
                     <label className="block text-sm font-medium text-gray-300 mb-2">
                        回滚行数
                     </label>
                     <div className="flex items-center space-x-4">
                       <input
                         type="range"
                         min="100"
                         max="100000"
                         step="100"
                         value={scrollback}
                         onChange={(e) => setScrollback(parseInt(e.target.value))}
                         className="flex-1"
                       />
                       <span className="text-sm text-gray-300 w-20">
                         {scrollback.toLocaleString()}
                       </span>
                     </div>
                     <p className="mt-2 text-xs text-gray-500">
                        设置终端可以保留的历史行数，较大的值会占用更多内存
                     </p>
                   </div>
                 </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'shortcuts' && (
          <ShortcutManager
            shortcuts={shortcuts}
            onUpdateShortcuts={onUpdateShortcuts}
          />
        )}

         {activeTab === 'general' && (
           <div className="p-6">
             <div className="mb-6">
                <h2 className="text-2xl font-bold text-white">通用设置</h2>
                <p className="text-gray-400">应用程序通用设置</p>
             </div>

             <div className="space-y-6">
               <div className="card p-6">
                  <h3 className="text-lg font-medium text-white mb-4">外观</h3>
                 
                 <div className="space-y-4">
                   <div>
                     <label className="block text-sm font-medium text-gray-300 mb-2">
                        语言
                     </label>
                     <div className="grid grid-cols-2 gap-2">
                       <button
                         className={`px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                           language === 'zh-CN'
                             ? 'bg-primary-600 text-white'
                             : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                         }`}
                         onClick={() => handleLanguageChange('zh-CN')}
                       >
                         简体中文
                       </button>
                       <button
                         className={`px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                           language === 'en'
                             ? 'bg-primary-600 text-white'
                             : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                         }`}
                         onClick={() => handleLanguageChange('en')}
                       >
                         English
                       </button>
                     </div>
                   </div>
                 </div>
               </div>

               <div className="card p-6">
                  <h3 className="text-lg font-medium text-white mb-4">应用程序</h3>
                 
                 <div className="space-y-4">
                   <div className="flex items-center justify-between">
                     <div>
                       <label className="block text-sm font-medium text-gray-300">
                          开机自启动
                        </label>
                        <p className="text-sm text-gray-500">系统启动时自动运行应用程序</p>
                     </div>
                     <label className="relative inline-flex items-center cursor-pointer">
                       <input
                         type="checkbox"
                         className="sr-only peer"
                         defaultChecked={false}
                       />
                       <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                     </label>
                   </div>
                   
                   <div className="flex items-center justify-between">
                     <div>
                       <label className="block text-sm font-medium text-gray-300">
                          自动更新
                        </label>
                        <p className="text-sm text-gray-500">自动检查并安装更新</p>
                     </div>
                     <label className="relative inline-flex items-center cursor-pointer">
                       <input
                         type="checkbox"
                         className="sr-only peer"
                         defaultChecked={true}
                       />
                       <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                     </label>
                   </div>
                 </div>
               </div>

               <div className="card p-6">
                  <h3 className="text-lg font-medium text-white mb-4">数据管理</h3>
                 
                 <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        导出配置
                      </label>
                      <p className="text-sm text-gray-500 mb-3">
                        将主机配置、连接历史等数据导出为JSON文件
                      </p>
                      <button className="btn btn-secondary">
                        导出数据
                      </button>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        导入配置
                      </label>
                      <p className="text-sm text-gray-500 mb-3">
                        从JSON文件导入主机配置、连接历史等数据
                      </p>
                      <button className="btn btn-secondary">
                        导入数据
                      </button>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        重置数据
                      </label>
                      <p className="text-sm text-gray-500 mb-3">
                        清除所有主机配置、连接历史等数据，此操作不可恢复
                      </p>
                      <button className="btn btn-danger">
                        清除所有数据
                      </button>
                    </div>
                 </div>
               </div>

               <div className="card p-6">
                  <h3 className="text-lg font-medium text-white mb-4">关于</h3>
                 
                 <div className="space-y-3">
                   <div className="flex items-center space-x-3">
                     <div className="w-12 h-12 bg-primary-600 rounded-lg flex items-center justify-center">
                       <span className="text-white font-bold text-xl">S</span>
                     </div>
                     <div>
                        <h4 className="text-lg font-medium text-white">SCTerm</h4>
                        <p className="text-sm text-gray-400">版本 1.0.0</p>
                     </div>
                   </div>
                   
                   <p className="text-gray-300">
                      一个现代化的SSH终端管理器，支持多主机连接、终端定制和快捷键配置。
                   </p>
                   
                   <div className="pt-4 border-t border-gray-700">
                     <div className="flex space-x-4">
                       <button className="text-sm text-primary-400 hover:text-primary-300">
                          检查更新
                        </button>
                        <button className="text-sm text-primary-400 hover:text-primary-300">
                          用户手册
                        </button>
                        <button className="text-sm text-primary-400 hover:text-primary-300">
                          报告问题
                        </button>
                     </div>
                   </div>
                 </div>
               </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}