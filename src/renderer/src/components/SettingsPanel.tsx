import React, { useState, useEffect, useRef } from 'react'
import { TerminalConfig, TerminalTheme, AppConfig } from '../../../shared/types'
import { TERMINAL_THEMES, withAlpha } from '../../../shared/terminal-themes'
import { useLocale } from '../LocaleContext'

interface SettingsPanelProps {
  terminalConfig: TerminalConfig
  appConfig: AppConfig
  onUpdateTerminalConfig: (config: Partial<TerminalConfig>) => void
  onUpdateAppConfig: (config: Partial<AppConfig>) => void
}

const THEMES: TerminalTheme[] = TERMINAL_THEMES

export function SettingsPanel({
  terminalConfig,
  appConfig,
  onUpdateTerminalConfig,
  onUpdateAppConfig
}: SettingsPanelProps): React.ReactElement {
  const { t } = useLocale()
  const [activeTab, setActiveTab] = useState<'terminal' | 'general'>('terminal')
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

  // 防止 external config 更新时回写
  const externalUpdateRef = useRef(false)

  useEffect(() => {
    externalUpdateRef.current = true
    setFontSize(terminalConfig.fontSize)
    setFontFamily(terminalConfig.fontFamily)
    setSelectedTheme(terminalConfig.theme.name)
    setCursorStyle(terminalConfig.cursorStyle)
    setCursorBlink(terminalConfig.cursorBlink)
    setScrollback(terminalConfig.scrollback)
    externalUpdateRef.current = false
  }, [terminalConfig])

  // 所有终端设置即时生效（debounce 避免 slider 高频触发）
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const debouncedUpdate = (config: Partial<TerminalConfig>) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      onUpdateTerminalConfig(config)
    }, 150)
  }

  // 字体大小即时生效
  useEffect(() => {
    if (externalUpdateRef.current) return
    if (fontSize !== terminalConfig.fontSize) {
      debouncedUpdate({ fontSize })
    }
  }, [fontSize])

  // 字体家族即时生效
  useEffect(() => {
    if (externalUpdateRef.current) return
    if (fontFamily !== terminalConfig.fontFamily) {
      debouncedUpdate({ fontFamily })
    }
  }, [fontFamily])

  // 主题即时生效
  useEffect(() => {
    if (externalUpdateRef.current) return
    const theme = THEMES.find(t => t.name === selectedTheme)
    if (theme && theme.name !== terminalConfig?.theme?.name) {
      onUpdateTerminalConfig({ theme })
    }
  }, [selectedTheme])

  // 光标样式即时生效
  useEffect(() => {
    if (externalUpdateRef.current) return
    if (cursorStyle !== terminalConfig.cursorStyle) {
      onUpdateTerminalConfig({ cursorStyle })
    }
  }, [cursorStyle])

  // 光标闪烁即时生效
  useEffect(() => {
    if (externalUpdateRef.current) return
    if (cursorBlink !== terminalConfig.cursorBlink) {
      onUpdateTerminalConfig({ cursorBlink })
    }
  }, [cursorBlink])

  // 回滚行数即时生效
  useEffect(() => {
    if (externalUpdateRef.current) return
    if (scrollback !== terminalConfig.scrollback) {
      debouncedUpdate({ scrollback })
    }
  }, [scrollback])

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

  const handleLanguageChange = (newLanguage: 'zh-CN' | 'en') => {
    setLanguage(newLanguage)
    onUpdateAppConfig({ language: newLanguage })
  }

  const handleToggleStartAtLogin = (checked: boolean) => {
    setStartAtLogin(checked)
    onUpdateAppConfig({ startAtLogin: checked })
    showStatus(checked ? t.settings.status.startAtLoginOn : t.settings.status.startAtLoginOff)
  }

  const handleToggleAutoUpdates = (checked: boolean) => {
    setAutoCheckUpdates(checked)
    onUpdateAppConfig({ autoCheckUpdates: checked })
    showStatus(checked ? t.settings.status.autoUpdateOn : t.settings.status.autoUpdateOff)
  }

  const handleExportConfig = async () => {
    const result = await window.electronAPI.exportConfig()
    if (result.success) {
      showStatus(t.settings.status.configExported + ` ${result.filePath}`)
      return
    }

    if (result.error !== 'User canceled') {
      showStatus(t.settings.status.configExportFailed + `: ${result.error}`)
    }
  }

  const handleImportConfig = async () => {
    const result = await window.electronAPI.importConfig()
    if (result.success) {
      showStatus(t.settings.status.configImported)
      window.setTimeout(() => window.location.reload(), 500)
      return
    }

    if (result.error !== 'User canceled') {
      showStatus(t.settings.status.configImportFailed + `: ${result.error}`)
    }
  }

  const handleResetData = async () => {
    const confirmed = window.confirm('这将清除所有主机配置、快捷键和应用设置，确定继续吗？')
    if (!confirmed) {
      return
    }

    const result = await window.electronAPI.resetConfig()
    if (result.success) {
      showStatus(t.settings.status.dataReset)
      window.setTimeout(() => window.location.reload(), 500)
      return
    }

    showStatus(t.settings.status.dataResetFailed + `: ${result.error}`)
  }

  const handleCheckUpdates = async () => {
    const result = await window.electronAPI.checkForUpdates()
    showStatus(result.error || t.settings.status.alreadyLatest)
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
  const inputBg = withAlpha(fgColor, 0.08)
  const subtleText = theme.brightBlack || '#5a5a5a'

  return (
    <div className="h-full flex" style={{ backgroundColor: bgColor, color: fgColor }}>
      {/* Sidebar */}
      <div className="w-48 shrink-0 border-r" style={{ backgroundColor: sidebarBg, borderColor }}>
         <div className="p-4">
            <h2 className="text-sm font-semibold mb-4" style={{ color: fgColor }}>{t.settings.title}</h2>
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
                {t.settings.terminal}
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
                {t.settings.general}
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
                  <h2 className="text-base font-semibold" style={{ color: fgColor }}>{t.settings.terminal}</h2>
                  <p className="text-xs" style={{ color: mutedColor }}>{t.settings.terminalDesc}</p>
               </div>
               
             </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left Column */}
              <div className="space-y-4">
                 <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                    <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>{t.settings.font.title}</h3>
                   
                   <div className="space-y-3">
                     <div>
                       <label className="block text-xs font-medium mb-1.5" style={{ color: mutedColor }}>
                          {t.settings.font.size}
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
                          {t.settings.font.family}
                        </label>
                       <input
                         type="text"
                         className="input w-full text-xs"
                         style={{ backgroundColor: inputBg, color: fgColor, borderColor }}
                         value={fontFamily}
                         onChange={(e) => setFontFamily(e.target.value)}
                          placeholder="Menlo, Monaco, monospace"
                        />
                        <p className="mt-1 text-xs" style={{ color: subtleText }}>
                          {t.settings.font.familyHint}
                        </p>
                     </div>
                   </div>
                 </div>

                 <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                    <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>{t.settings.cursor.title}</h3>
                   
                   <div className="space-y-3">
                     <div>
                       <label className="block text-xs font-medium mb-1.5" style={{ color: mutedColor }}>
                          {t.settings.cursor.style}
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
                            {t.settings.cursor.blink}
                          </label>
                          <p className="text-xs" style={{ color: subtleText }}>{t.settings.cursor.blinkHint}</p>
                       </div>
                       <label className="relative inline-flex items-center cursor-pointer">
                         <input
                           type="checkbox"
                           className="sr-only peer"
                           checked={cursorBlink}
                           onChange={(e) => setCursorBlink(e.target.checked)}
                         />
                         <div
                           className="w-10 h-5 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all"
                           style={{ backgroundColor: cursorBlink ? accentColor : inputBg }}
                         ></div>
                       </label>
                     </div>
                   </div>
                 </div>
              </div>

              {/* Right Column */}
              <div className="space-y-4">
                 <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                    <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>{t.settings.theme.title}</h3>
                   
                   <div className="space-y-2.5">
                     <div>
                       <select
                         className="input w-full text-xs"
                         style={{ backgroundColor: inputBg, color: fgColor, borderColor }}
                         value={selectedTheme}
                         onChange={(e) => setSelectedTheme(e.target.value)}
                         aria-label={t.settings.theme.select}
                       >
                         {THEMES.map(theme => (
                           <option key={theme.name} value={theme.name}>
                             {theme.name}
                           </option>
                         ))}
                       </select>
                     </div>
                     
                     <div className="flex flex-wrap gap-1.5 pt-0.5">
                       {THEMES.map(theme => {
                         const isSelected = selectedTheme === theme.name
                         return (
                           <button
                             key={theme.name}
                             type="button"
                             className="w-6 h-6 rounded-full flex items-center justify-center transition-transform hover:scale-110"
                             style={{
                               backgroundColor: theme.background,
                               border: isSelected ? `2px solid ${accentColor}` : `1px solid ${borderColor}`,
                               boxShadow: isSelected ? `0 0 0 1px ${accentColor}` : undefined
                             }}
                             onClick={() => setSelectedTheme(theme.name)}
                             title={theme.name}
                             aria-label={theme.name}
                           >
                             <span
                               className="w-2 h-2 rounded-full"
                               style={{ backgroundColor: theme.foreground }}
                             />
                           </button>
                         )
                       })}
                     </div>
                   </div>
                 </div>

                 <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                    <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>{t.settings.performance.title}</h3>
                   
                   <div>
                     <label className="block text-xs font-medium mb-1.5" style={{ color: mutedColor }}>
                        {t.settings.performance.scrollback}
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
                        {t.settings.performance.scrollbackHint}
                     </p>
                   </div>
                 </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'general' && (
           <div className="p-4">
             <div className="mb-4">
                <h2 className="text-base font-semibold" style={{ color: fgColor }}>{t.settings.general}</h2>
                <p className="text-xs" style={{ color: mutedColor }}>{t.settings.generalDesc}</p>
             </div>

             <div className="space-y-4">
               <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                  <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>{t.settings.appearance.title}</h3>
                 
                 <div className="space-y-3">
                   <div>
                     <label className="block text-xs font-medium mb-1.5" style={{ color: mutedColor }}>
                        {t.settings.appearance.language}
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
                  <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>{t.settings.app.title}</h3>
                 
                 <div className="space-y-3">
                   <div className="flex items-center justify-between">
                     <div>
                       <label className="block text-xs font-medium" style={{ color: mutedColor }}>
                          {t.settings.app.startAtLogin}
                        </label>
                        <p className="text-xs" style={{ color: subtleText }}>{t.settings.app.startAtLoginHint}</p>
                     </div>
                     <label className="relative inline-flex items-center cursor-pointer">
                       <input
                         type="checkbox"
                         className="sr-only peer"
                         checked={startAtLogin}
                         onChange={(e) => handleToggleStartAtLogin(e.target.checked)}
                       />
                       <div
                         className="w-10 h-5 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all"
                         style={{ backgroundColor: startAtLogin ? accentColor : inputBg }}
                       ></div>
                     </label>
                   </div>
                   
                   <div className="flex items-center justify-between">
                     <div>
                       <label className="block text-xs font-medium" style={{ color: mutedColor }}>
                          {t.settings.app.autoUpdate}
                        </label>
                        <p className="text-xs" style={{ color: subtleText }}>{t.settings.app.autoUpdateHint}</p>
                     </div>
                     <label className="relative inline-flex items-center cursor-pointer">
                       <input
                         type="checkbox"
                         className="sr-only peer"
                         checked={autoCheckUpdates}
                         onChange={(e) => handleToggleAutoUpdates(e.target.checked)}
                       />
                       <div
                         className="w-10 h-5 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all"
                         style={{ backgroundColor: autoCheckUpdates ? accentColor : inputBg }}
                       ></div>
                     </label>
                   </div>
                 </div>
               </div>

               <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                  <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>{t.settings.data.title}</h3>
                 
                 <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: mutedColor }}>
                        {t.settings.data.export}
                      </label>
                      <p className="text-xs mb-2" style={{ color: subtleText }}>
                        {t.settings.data.exportHint}
                      </p>
                      <button className="btn btn-secondary text-xs" onClick={handleExportConfig}>
                        {t.settings.data.exportBtn}
                      </button>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: mutedColor }}>
                        {t.settings.data.import}
                      </label>
                      <p className="text-xs mb-2" style={{ color: subtleText }}>
                        {t.settings.data.importHint}
                      </p>
                      <button className="btn btn-secondary text-xs" onClick={handleImportConfig}>
                        {t.settings.data.importBtn}
                      </button>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: mutedColor }}>
                        {t.settings.data.reset}
                      </label>
                      <p className="text-xs mb-2" style={{ color: subtleText }}>
                        {t.settings.data.resetHint}
                      </p>
                      <button className="btn btn-danger text-xs" onClick={handleResetData}>
                        {t.settings.data.resetBtn}
                      </button>
                    </div>
                 </div>
               </div>

               <div className="rounded-lg p-4" style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}>
                  <h3 className="text-sm font-medium mb-3" style={{ color: fgColor }}>{t.settings.about.title}</h3>
                 
                 <div className="space-y-2">
                   <div className="flex items-center space-x-2">
                     <img src="./logo.png" alt="SCTerm" className="w-10 h-10 rounded-lg" />
                     <div>
                        <h4 className="text-sm font-medium" style={{ color: fgColor }}>{t.app.title}</h4>
                        <p className="text-xs" style={{ color: mutedColor }}>{t.settings.about.version} {appVersion}</p>
                     </div>
                   </div>
                   
                   <p className="text-xs" style={{ color: mutedColor }}>
                      {t.settings.about.description}
                   </p>
                   
                   <div className="pt-3 border-t" style={{ borderColor }}>
                     <div className="flex space-x-3">
                        <button
                          className="text-xs"
                          style={{ color: accentColor }}
                          onClick={handleCheckUpdates}
                        >
                          {t.settings.about.checkUpdate}
                        </button>
                        <button
                          className="text-xs"
                          style={{ color: accentColor }}

                          onClick={handleOpenHelp}
                        >
                          {t.settings.about.userManual}
                        </button>
                        <button
                          className="text-xs"
                          style={{ color: accentColor }}
                          onClick={handleReportIssue}
                        >
                          {t.settings.about.reportIssue}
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
