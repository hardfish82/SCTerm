import React from 'react'
import { ResourceMetrics } from '../../../shared/types'
import { ThemeColors } from '../../../shared/terminal-themes'
import { useLocale } from '../LocaleContext'

interface ResourceMonitorProps {
  metrics?: ResourceMetrics
  isLoading?: boolean
  themeColors?: ThemeColors
}

const ResourceMonitor: React.FC<ResourceMonitorProps> = ({
  metrics,
  isLoading = false,
  themeColors: tc
}) => {
  const { t } = useLocale()

  const isLightTheme = React.useMemo(() => {
    const hex = (tc?.bg || '#1e1e1e').replace('#', '')
    if (hex.length !== 6) return false
    const r = parseInt(hex.slice(0, 2), 16)
    const g = parseInt(hex.slice(2, 4), 16)
    const b = parseInt(hex.slice(4, 6), 16)
    return (0.299 * r + 0.587 * g + 0.114 * b) > 140
  }, [tc?.bg])

  const textColor = tc?.text || '#e5e7eb'
  const mutedColor = tc?.muted || '#9ca3af'
  const successColor = isLightTheme ? '#15803d' : '#16a34a'
  const warningColor = isLightTheme ? '#b45309' : '#d97706'
  const dangerColor = isLightTheme ? '#b91c1c' : '#dc2626'
  const accentColor = isLightTheme ? '#1d4ed8' : '#3b82f6'
  const trackColor = isLightTheme ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.15)'

  if (isLoading) {
    return (
      <div className="flex items-center space-x-4 text-xs" style={{ color: mutedColor }}>
        <div className="animate-pulse">{t.resourceMonitor.connecting}</div>
      </div>
    )
  }

  if (!metrics) {
    return (
      <div className="flex items-center space-x-4 text-xs" style={{ color: mutedColor }}>
        <span>{t.resourceMonitor.disconnected}</span>
      </div>
    )
  }

  const formatMemory = (mb: number): string => {
    if (mb >= 1024) {
      return `${(mb / 1024).toFixed(1)}G`
    }
    return `${mb.toFixed(0)}M`
  }

  const formatDisk = (gb: number): string => {
    if (gb >= 1024) {
      return `${(gb / 1024).toFixed(1)}T`
    }
    return `${gb.toFixed(1)}G`
  }

  const formatSpeed = (kbPerSec: number): string => {
    if (kbPerSec >= 1024) {
      return `${(kbPerSec / 1024).toFixed(1)}MB/s`
    }
    return `${kbPerSec.toFixed(1)}KB/s`
  }

  const getUsageColor = (usage: number): string => {
    if (usage >= 90) return dangerColor
    if (usage >= 70) return warningColor
    return successColor
  }

  const renderProgressBar = (percentage: number) => {
    const clamped = Math.min(100, Math.max(0, percentage))
    return (
      <div
        className="h-2 flex-1 min-w-[36px] max-w-[96px] rounded-full overflow-hidden"
        style={{ backgroundColor: trackColor }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${clamped}%`,
            backgroundColor: getUsageColor(clamped)
          }}
        />
      </div>
    )
  }

  return (
    <div className="flex items-center justify-between gap-4 w-full min-w-0 text-xs">
      {/* CPU */}
      <div className="flex items-center gap-2 flex-1 min-w-[110px] max-w-[190px]">
        <span className="shrink-0" style={{ color: mutedColor }}>{t.resourceMonitor.cpu}</span>
        <span
          className="font-semibold shrink-0 w-9 text-right"
          style={{ color: getUsageColor(metrics.cpu.usage) }}
        >
          {metrics.cpu.usage.toFixed(0)}%
        </span>
        {renderProgressBar(metrics.cpu.usage)}
      </div>

      {/* 内存 */}
      <div className="flex items-center gap-2 flex-1 min-w-[155px] max-w-[250px]">
        <div className="flex flex-col leading-tight shrink-0">
          <span className="font-semibold whitespace-nowrap" style={{ color: textColor }}>
            {formatMemory(metrics.memory.used)}/{formatMemory(metrics.memory.total)}
          </span>
          <span className="text-[11px] whitespace-nowrap" style={{ color: mutedColor }}>
            {t.resourceMonitor.memory}{' '}
            <span className="font-semibold" style={{ color: getUsageColor(metrics.memory.usage) }}>
              {metrics.memory.usage.toFixed(0)}%
            </span>
          </span>
        </div>
        {renderProgressBar(metrics.memory.usage)}
      </div>

      {/* 磁盘 */}
      <div className="flex items-center gap-2 flex-1 min-w-[155px] max-w-[250px]">
        <div className="flex flex-col leading-tight shrink-0">
          <span className="font-semibold whitespace-nowrap" style={{ color: textColor }}>
            {formatDisk(metrics.disk.used)}/{formatDisk(metrics.disk.total)}
          </span>
          <span className="text-[11px] whitespace-nowrap" style={{ color: mutedColor }}>
            {t.resourceMonitor.disk}{' '}
            <span className="font-semibold" style={{ color: getUsageColor(metrics.disk.usage) }}>
              {metrics.disk.usage.toFixed(0)}%
            </span>
          </span>
        </div>
        {renderProgressBar(metrics.disk.usage)}
      </div>

      {/* 网络 */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex flex-col leading-tight">
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span style={{ color: accentColor }}>↑</span>
            <span className="font-semibold" style={{ color: accentColor }}>
              {formatSpeed(metrics.network.uploadSpeed)}
            </span>
          </div>
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span style={{ color: successColor }}>↓</span>
            <span className="font-semibold" style={{ color: successColor }}>
              {formatSpeed(metrics.network.downloadSpeed)}
            </span>
          </div>
        </div>
      </div>

      {/* 更新时间 */}
      <div className="flex flex-col leading-tight shrink-0 text-right">
        <div className="text-[11px]" style={{ color: mutedColor }}>{t.resourceMonitor.time}</div>
        <div className="text-[11px] font-medium whitespace-nowrap" style={{ color: textColor }}>
          {new Date(metrics.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    </div>
  )
}

export default ResourceMonitor
