import React from 'react'
import { ResourceMetrics } from '../../../shared/types'
import { useLocale } from '../LocaleContext'

interface ResourceMonitorProps {
  metrics?: ResourceMetrics
  isLoading?: boolean
}

const ResourceMonitor: React.FC<ResourceMonitorProps> = ({ metrics, isLoading = false }) => {
  const { t } = useLocale()
  
  if (isLoading) {
    return (
      <div className="flex items-center space-x-4 text-sm">
        <div className="animate-pulse">{t.resourceMonitor.connecting}</div>
      </div>
    )
  }

  if (!metrics) {
    return (
      <div className="flex items-center space-x-4 text-sm text-gray-400">
        <span>未连接</span>
      </div>
    )
  }

  // 格式化函数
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

  // 生成进度条
  const renderProgressBar = (percentage: number, width: number = 40) => {
    const filledBlocks = Math.floor((percentage / 100) * width)
    const emptyBlocks = width - filledBlocks
    
    return (
      <span className="inline-block font-mono">
        {'█'.repeat(filledBlocks)}
        {'░'.repeat(emptyBlocks)}
      </span>
    )
  }

  // 获取颜色类名基于使用率
  const getUsageColor = (usage: number): string => {
    if (usage >= 90) return 'text-red-400'
    if (usage >= 70) return 'text-yellow-400'
    return 'text-green-400'
  }

  return (
    <div className="flex items-center space-x-6">
      {/* CPU */}
      <div className="flex flex-col min-w-[140px]">
        <div className="flex items-center space-x-2">
          <span className={`font-medium ${getUsageColor(metrics.cpu.usage)}`}>
            {metrics.cpu.usage.toFixed(0)}%
          </span>
          <div className="flex-1">
            {renderProgressBar(metrics.cpu.usage, 32)}
          </div>
        </div>
      </div>

      {/* 内存 */}
      <div className="flex flex-col min-w-[160px]">
        <div className="flex items-center space-x-2">
          <div className="flex flex-col">
            <span className={`text-xs font-medium ${getUsageColor(metrics.memory.usage)}`}>
              {formatMemory(metrics.memory.used)}/{formatMemory(metrics.memory.total)}
            </span>
            <span className="text-xs text-gray-500">
              {metrics.memory.usage.toFixed(0)}%
            </span>
          </div>
          <div className="flex-1">
            {renderProgressBar(metrics.memory.usage, 24)}
          </div>
        </div>
      </div>

      {/* 磁盘 */}
      <div className="flex flex-col min-w-[160px]">
        <div className="flex items-center space-x-2">
          <div className="flex flex-col">
            <span className={`text-xs font-medium ${getUsageColor(metrics.disk.usage)}`}>
              {formatDisk(metrics.disk.used)}/{formatDisk(metrics.disk.total)}
            </span>
            <span className="text-xs text-gray-500">
              {metrics.disk.usage.toFixed(0)}%
            </span>
          </div>
          <div className="flex-1">
            {renderProgressBar(metrics.disk.usage, 24)}
          </div>
        </div>
      </div>

      {/* 网络 */}
      <div className="flex flex-col min-w-[120px]">
        <div className="flex flex-col">
          <div className="flex items-center space-x-1">
            <span className="text-xs text-blue-400">↑</span>
            <span className="text-xs font-medium text-blue-400">
              {formatSpeed(metrics.network.uploadSpeed)}
            </span>
          </div>
          <div className="flex items-center space-x-1">
            <span className="text-xs text-green-400">↓</span>
            <span className="text-xs font-medium text-green-400">
              {formatSpeed(metrics.network.downloadSpeed)}
            </span>
          </div>
        </div>
      </div>

      {/* 更新时间 */}
      <div className="flex flex-col min-w-[60px]">
        <div className="text-xs text-gray-400 mb-1">时间</div>
        <div className="text-xs text-gray-500">
          {new Date(metrics.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    </div>
  )
}

export default ResourceMonitor