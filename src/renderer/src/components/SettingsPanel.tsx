import React, { useState, useEffect } from 'react'
import { TerminalConfig, TerminalTheme, AppConfig, ShortcutConfig } from '../../../shared/types'
import { TERMINAL_THEMES, withAlpha } from '../../../shared/terminal-themes'
import { ShortcutManager } from './ShortcutManager'

interface SettingsPanelProps {
  terminalConfig: TerminalConfig
  shortcuts: ShortcutConfig[]
  appConfig: AppConfig
  onUpdateTerminalConfig: (config: Partial<TerminalConfig>) => void
  onUpdateShortcuts: (shortcuts: ShortcutConfig[]) => void
  onUpdateAppConfig: (config: Partial<AppConfig>) => void
}

const THEMES: TerminalTheme[] = TERMINAL_THEMES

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
  const [startAtLogin, setStartAtLogin] = useState(appConfig.startAtLogin)
  const [autoCheckUpdates, setAutoCheckUpdates] = useState(appConfig.autoCheckUpdates)
  const [appVersion, setAppVersion] = useState('1.0.0')
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    setFontSize(terminalConfig.fontSize)
    setFontFamily(terminalConfig.fontFamily)
    setSelectedTheme(terminalConfig.theme.name)
    setCursorStyle(terminalConfig.cursorStyle)
    setCursorBlink(terminalConfig.cursorBlink)
    setScrollback(terminalConfig.scrollback)
  }, [terminalConfig])

  useEffect(() => {
    setLanguage(appConfig.language || 'zh-CN')
    setStartAtLogin(appConfig.startAtLogin)
    setAutoCheckUpdates(appConfig.autoCheckUpdates)
  }, [appConfig])

  useEffect(() => {
    window.electronAPI
      .getAppInfo()
      .then((info) => setAppVersion(info.version))
      .catch((error) => {
        console.error('Failed to load app info:', error)
      })
  }, [])

  const showStatus = (message: string) => {
    setStatusMessage(message)
    window.setTimeout(() => {
      setStatusMessage((currentMessage) => (currentMessage === message ? null : currentMessage))
    }, 3000)
  }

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

  const handleToggleStartAtLogin = (checked: boolean) => {
    setStartAtLogin(checked)
    onUpdateAppConfig({ startAtLogin: checked })
    showStatus(checked ? '已启用开机自启动' : '已关闭开机自启动')
  }

  const handleToggleAutoUpdates = (checked: boolean) => {
    setAutoCheckUpdates(checked)
    onUpdateAppConfig({ autoCheckUpdates: checked })
    showStatus(checked ? '已启用自动更新检查' : '已关闭自动更新检查')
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

  const handleExportConfig = async () => {
    const result = await window.electronAPI.exportConfig()
    if (result.success) {
      showStatus(`配置已导出到 ${result.filePath}`)
      return
    }

    if (result.error !== 'User canceled') {
      showStatus(`导出失败: ${result.error}`)
    }
  }

  const handleImportConfig = async () => {
    const result = await window.electronAPI.importConfig()
    if (result.success) {
      showStatus('配置已导入，应用将重新加载')
      window.setTimeout(() => window.location.reload(), 500)
      return
    }

    if (result.error !== 'User canceled') {
      showStatus(`导入失败: ${result.error}`)
    }
  }

  const handleResetData = async () => {
    const confirmed = window.confirm('这将清除所有主机配置、快捷键和应用设置，确定继续吗？')
    if (!confirmed) {
      return
    }

    const result = await window.electronAPI.resetConfig()
    if (result.success) {
      showStatus('数据已重置，应用将重新加载')
      window.setTimeout(() => window.location.reload(), 500)
      return
    }

    showStatus(`重置失败: ${result.error}`)
  }

  const handleCheckUpdates = async () => {
    const result = await window.electronAPI.checkForUpdates()
    showStatus(result.error || '当前已是最新版本')
  }

  const handleOpenHelp = async () => {
    await navigator.clipboard.writeText(
      'SCTerm 使用提示:\n1. 使用设置页可配置终端外观、快捷键和应用行为。\n2. 可通过“导出配置/导入配置”迁移主机与偏好设置。\n3. 终端标签支持在设置中自定义快捷键。'
    )
    showStatus('使用说明已复制到剪贴板')
  }

  const handleReportIssue = async () => {
    await navigator.clipboard.writeText(
      `SCTerm ${appVersion}\nLanguage: ${language}\nUserAgent: ${navigator.userAgent}`
    )
    showStatus('诊断信息已复制到剪贴板，可粘贴到问题反馈中')
  }

  const theme = terminalConfig.theme
  const bgColor = theme.background || '#1e1e1e'
  const fgColor = theme.foreground || '#e5e5e5'
  const mutedColor = theme.brightBlack || '#666666'
  const accentColor = theme.blue || '#2472c8'
  const borderColor = theme.brightBlack ? withAlpha(theme.brightBlack, 0.4) : 'rgba(255,255,255,0.08)'
  const cardBg = theme.brightBlack ? withAlpha(theme.brightBlack, 0.15) : 'rgba(255,255,255,0.05)'
  const sidebarBg = theme.brightBlack ? withAlpha(theme.black || theme.brightBlack, 0.3) : 'rgba(0,0,0,0.2)'
  const inputBg = theme.black || '#1e1e1e'
  const subtleText = theme.brightBlack || '#5a5a5a'

  return (
    <div className="h-full flex" style={{ backgroundColor: bgColor, color: fgColor }}>
      {/* Sidebar */}
      <div className="w-48 shrink-0 border-r" style={{ backgroundColor: sidebarBg, borderColor }}>
         <div className="p-4">
            <h2 className="text-sm font-semibold mb-4" style={{ color: fgColor }}>设置</h2>
           <nav className="space-y-0.5">
             <button
               className={`w-full text-left px-3 py-2 rounded text-xs transition-colors ${
                 activeTab === 'terminal'
                   ? 'bg-primary-600 text-white'
                   : ''
               }`}
               style={
                 activeTab === 'terminal'
                   ? {}
                   : { color: mutedColor }
               }
               onClick={() => setActiveTab('terminal')}
               onMouseEnter={(e) => {
                 if (activeTab !== 'terminal') (e.target as HTMLElement).style.color = fgColor
               }}
               onMouseLeave={(e) => {
                 if (activeTab !== 'terminal') (e.target as HTMLElement).style.color = mutedColor
               }}
             >
                终端设置
             </button>
             <button
               className={`w-full text-left px-3 py-2 rounded text-xs transition-colors ${
                 activeTab === 'shortcuts'
                   ? 'bg-primary-600 text-white'
                   : ''
               }`}
               style={
                 activeTab === 'shortcuts'
                   ? {}
                   : { color: mutedColor }
               }
               onClick={() => setActiveTab('shortcuts')}
               onMouseEnter={(e) => {
                 if (activeTab !== 'shortcuts') (e.target as HTMLElement).style.color = fgColor
               }}
               onMouseLeave={(e) => {
                 if (activeTab !== 'shortcuts') (e.target as HTMLElement).style.color = mutedColor
               }}
             >
                快捷键
             </button>
             <button
               className={`w-full text-left px-3 py-2 rounded text-xs transition-colors ${
                 activeTab === 'general'
                   ? 'bg-primary-600 text-white'
                   : ''
               }`}
               style={
                 activeTab === 'general'
                   ? {}
                   : { color: mutedColor }
               }
               onClick={() => setActiveTab('general')}
               onMouseEnter={(e) => {
                 if (activeTab !== 'general') (e.target as HTMLElement).style.color = fgColor
               }}
               onMouseLeave={(e) => {
                 if (activeTab !== 'general') (e.target as HTMLElement).style.color = mutedColor
               }}
             >
                通用设置
             </button>
           </nav>
         </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {statusMessage && (
          <div className="px-4 pt-4">
            <div className="rounded-lg border px-3 py-2 text-xs" style={{ borderColor: accentColor + '40', backgroundColor: accentColor + '18', color: fgColor }}>
              {statusMessage}
            </div>
          </div>
        )}
        {activeTab === 'terminal' && (
          <div className="p-4">
             <div className="flex items-center justify-between mb-4">
               <div>
                  <h2 className="text-base font-semibold" style={{ color: fgColor }}>终端设置</h2>
                  <p className="text-xs" style={{ color: mutedColor }}>自定义终端外观和行为</p>
               </div>
               
               <div className="flex space-x-2">
                 <button
                   className="btn btn-secondary text-xs"
                   onClick={handleResetTerminalSettings}
                 >
                    重置
                 </button>
                 <button
                   className="btn btn-primary text-xs"
                   onClick={handleSaveTerminalSettings}
                 >
                    保存
                 </button>
               </div>
             </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left Column */}
              <div className="space-y-4">
                 <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                    <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>字体设置</h3>
                   
                   <div className="space-y-3">
                     <div>
                       <label className="block text-xs font-medium mb-1.5" style={{ color: mutedColor }}>
                          字体大小
                       </label>
                       <div className="flex items-center space-x-3">
                         <input
                           type="range"
                           min="8"
                           max="32"
                           step="1"
                           value={fontSize}
                           onChange={(e) => setFontSize(parseInt(e.target.value))}
                           className="flex-1"
                         />
                         <span className="text-xs w-10" style={{ color: mutedColor }}>{fontSize}px</span>
                       </div>
                     </div>
                     
                     <div>
                        <label className="block text-xs font-medium mb-1.5" style={{ color: mutedColor }}>
                          字体家族
                        </label>
                       <input
                         type="text"
                         className="input w-full text-xs"
                         style={{ backgroundColor: inputBg, color: fgColor, borderColor }}
                         value={fontFamily}
                         onChange={(e) => setFontFamily(e.target.value)}
                          placeholder="例如: Menlo, Monaco, monospace"
                        />
                        <p className="mt-1 text-xs" style={{ color: subtleText }}>
                          输入字体家族名称，多个字体用逗号分隔
                        </p>
                     </div>
                   </div>
                 </div>

                 <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                    <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>光标设置</h3>
                   
                   <div className="space-y-3">
                     <div>
                       <label className="block text-xs font-medium mb-1.5" style={{ color: mutedColor }}>
                          光标样式
                       </label>
                       <div className="grid grid-cols-3 gap-1.5">
                         {(['block', 'underline', 'bar'] as const).map(style => (
                           <button
                             key={style}
                             className="px-3 py-1.5 rounded text-xs font-medium transition-colors"
                             style={
                               cursorStyle === style
                                 ? { backgroundColor: accentColor, color: '#fff' }
                                 : { backgroundColor: inputBg, color: mutedColor }
                             }
                             onClick={() => setCursorStyle(style)}
                           >
                             {style.charAt(0).toUpperCase() + style.slice(1)}
                           </button>
                         ))}
                       </div>
                     </div>
                     
                     <div className="flex items-center justify-between">
                       <div>
                         <label className="block text-xs font-medium" style={{ color: mutedColor }}>
                            光标闪烁
                          </label>
                          <p className="text-xs" style={{ color: subtleText }}>启用光标闪烁效果</p>
                       </div>
                       <label className="relative inline-flex items-center cursor-pointer">
                         <input
                           type="checkbox"
                           className="sr-only peer"
                           checked={cursorBlink}
                           onChange={(e) => setCursorBlink(e.target.checked)}
                         />
                         <div className="w-10 h-5 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all" style={{ backgroundColor: inputBg }}></div>
                       </label>
                     </div>
                   </div>
                 </div>
              </div>

              {/* Right Column */}
              <div className="space-y-4">
                 <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                    <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>选择主题</h3>
                   
                   <div className="space-y-3">
                     <div>
                       <label className="block text-xs font-medium mb-1.5" style={{ color: mutedColor }}>
                          选择主题
                       </label>
                       <select
                         className="input w-full text-xs"
                         style={{ backgroundColor: inputBg, color: fgColor, borderColor }}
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
                     
                     <div className="grid grid-cols-3 gap-2">
                       {THEMES.map(theme => (
                         <button
                           key={theme.name}
                           className="p-2 rounded border transition-all"
                           style={{
                             backgroundColor: selectedTheme === theme.name ? cardBg : inputBg,
                             borderColor: selectedTheme === theme.name ? accentColor : borderColor,
                             borderWidth: selectedTheme === theme.name ? 2 : 1,
                           }}
                           onClick={() => setSelectedTheme(theme.name)}
                         >
                           <div
                             className="w-full h-4 rounded mb-1"
                             style={{ backgroundColor: theme.background }}
                           />
                           <span className="text-xs" style={{ color: fgColor }}>
                             {theme.name}
                           </span>
                         </button>
                       ))}
                     </div>
                   </div>
                 </div>

                 <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                    <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>性能设置</h3>
                   
                   <div>
                     <label className="block text-xs font-medium mb-1.5" style={{ color: mutedColor }}>
                        回滚行数
                     </label>
                     <div className="flex items-center space-x-3">
                       <input
                         type="range"
                         min="100"
                         max="100000"
                         step="100"
                         value={scrollback}
                         onChange={(e) => setScrollback(parseInt(e.target.value))}
                         className="flex-1"
                       />
                       <span className="text-xs w-16" style={{ color: mutedColor }}>
                         {scrollback.toLocaleString()}
                       </span>
                     </div>
                     <p className="mt-1.5 text-xs" style={{ color: subtleText }}>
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
           <div className="p-4">
             <div className="mb-4">
                <h2 className="text-base font-semibold" style={{ color: fgColor }}>通用设置</h2>
                <p className="text-xs" style={{ color: mutedColor }}>应用程序通用设置</p>
             </div>

             <div className="space-y-4">
               <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                  <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>外观</h3>
                 
                 <div className="space-y-3">
                   <div>
                     <label className="block text-xs font-medium mb-1.5" style={{ color: mutedColor }}>
                        语言
                     </label>
                     <div className="grid grid-cols-2 gap-1.5">
                       <button
                         className="px-3 py-2 rounded text-xs font-medium transition-colors"
                         style={
                           language === 'zh-CN'
                             ? { backgroundColor: accentColor, color: '#fff' }
                             : { backgroundColor: inputBg, color: mutedColor }
                         }
                         onClick={() => handleLanguageChange('zh-CN')}
                       >
                         简体中文
                       </button>
                       <button
                         className="px-3 py-2 rounded text-xs font-medium transition-colors"
                         style={
                           language === 'en'
                             ? { backgroundColor: accentColor, color: '#fff' }
                             : { backgroundColor: inputBg, color: mutedColor }
                         }
                         onClick={() => handleLanguageChange('en')}
                       >
                         English
                       </button>
                     </div>
                   </div>
                 </div>
               </div>

               <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                  <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>应用程序</h3>
                 
                 <div className="space-y-3">
                   <div className="flex items-center justify-between">
                     <div>
                       <label className="block text-xs font-medium" style={{ color: mutedColor }}>
                          开机自启动
                        </label>
                        <p className="text-xs" style={{ color: subtleText }}>系统启动时自动运行应用程序</p>
                     </div>
                     <label className="relative inline-flex items-center cursor-pointer">
                       <input
                         type="checkbox"
                         className="sr-only peer"
                         checked={startAtLogin}
                         onChange={(e) => handleToggleStartAtLogin(e.target.checked)}
                       />
                       <div className="w-10 h-5 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all" style={{ backgroundColor: inputBg }}></div>
                     </label>
                   </div>
                   
                   <div className="flex items-center justify-between">
                     <div>
                       <label className="block text-xs font-medium" style={{ color: mutedColor }}>
                          自动更新
                        </label>
                        <p className="text-xs" style={{ color: subtleText }}>自动检查并安装更新</p>
                     </div>
                     <label className="relative inline-flex items-center cursor-pointer">
                       <input
                         type="checkbox"
                         className="sr-only peer"
                         checked={autoCheckUpdates}
                         onChange={(e) => handleToggleAutoUpdates(e.target.checked)}
                       />
                       <div className="w-10 h-5 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all" style={{ backgroundColor: inputBg }}></div>
                     </label>
                   </div>
                 </div>
               </div>

               <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                  <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>数据管理</h3>
                 
                 <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: mutedColor }}>
                        导出配置
                      </label>
                      <p className="text-xs mb-2" style={{ color: subtleText }}>
                        将主机配置、连接历史等数据导出为JSON文件
                      </p>
                      <button className="btn btn-secondary text-xs" onClick={handleExportConfig}>
                        导出数据
                      </button>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: mutedColor }}>
                        导入配置
                      </label>
                      <p className="text-xs mb-2" style={{ color: subtleText }}>
                        从JSON文件导入主机配置、连接历史等数据
                      </p>
                      <button className="btn btn-secondary text-xs" onClick={handleImportConfig}>
                        导入数据
                      </button>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: mutedColor }}>
                        重置数据
                      </label>
                      <p className="text-xs mb-2" style={{ color: subtleText }}>
                        清除所有主机配置、连接历史等数据，此操作不可恢复
                      </p>
                      <button className="btn btn-danger text-xs" onClick={handleResetData}>
                        清除所有数据
                      </button>
                    </div>
                 </div>
               </div>

               <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                  <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>关于</h3>
                 
                 <div className="space-y-2">
                   <div className="flex items-center space-x-2">
                     <div className="w-8 h-8 rounded flex items-center justify-center" style={{ backgroundColor: accentColor }}>
                       <span className="text-white font-bold text-sm">S</span>
                     </div>
                     <div>
                        <h4 className="text-sm font-medium" style={{ color: fgColor }}>SCTerm</h4>
                        <p className="text-xs" style={{ color: mutedColor }}>版本 {appVersion}</p>
                     </div>
                   </div>
                   
                   <p className="text-xs" style={{ color: mutedColor }}>
                      一个现代化的SSH终端管理器，支持多主机连接、终端定制和快捷键配置。
                   </p>
                   
                   <div className="pt-3 border-t" style={{ borderColor }}>
                     <div className="flex space-x-3">
                        <button
                          className="text-xs"
                          style={{ color: accentColor }}
                          onClick={handleCheckUpdates}
                        >
                          检查更新
                        </button>
                        <button
                          className="text-xs"
                          style={{ color: accentColor }}
                          onClick={handleOpenHelp}
                        >
                          用户手册
                        </button>
                        <button
                          className="text-xs"
                          style={{ color: accentColor }}
                          onClick={handleReportIssue}
                        >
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
