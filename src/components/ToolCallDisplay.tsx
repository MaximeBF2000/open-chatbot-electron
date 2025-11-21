import { useState } from 'react'
import { ChevronDown, ChevronUp, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import type { ToolCall } from '../types'

interface ToolCallDisplayProps {
  toolCall: ToolCall
  isCollapsed?: boolean
  onToggleCollapse?: () => void
}

export function ToolCallDisplay({
  toolCall,
  isCollapsed = false,
  onToggleCollapse
}: ToolCallDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(!isCollapsed)

  const handleToggle = () => {
    setIsExpanded(!isExpanded)
    onToggleCollapse?.()
  }

  const getStatusIcon = () => {
    switch (toolCall.status) {
      case 'calling':
        return <Loader2 size={14} className="animate-spin text-text-secondary" />
      case 'completed':
        return <CheckCircle2 size={14} className="text-green-500" />
      case 'error':
        return <XCircle size={14} className="text-red-500" />
      default:
        return null
    }
  }

  const getStatusText = () => {
    switch (toolCall.status) {
      case 'calling':
        return 'Calling...'
      case 'completed':
        return 'Completed'
      case 'error':
        return 'Error'
      default:
        return ''
    }
  }

  const formatToolName = (name: string) => {
    return name
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  return (
    <div className="mt-2 mb-1 border-l-2 border-border pl-3 py-1.5">
      <div
        className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
        onClick={handleToggle}
      >
        {isExpanded ? (
          <ChevronUp size={14} className="text-text-secondary" />
        ) : (
          <ChevronDown size={14} className="text-text-secondary" />
        )}
        <span className="text-xs font-medium text-text-secondary">
          {formatToolName(toolCall.toolName)}
        </span>
        {getStatusIcon()}
        <span className="text-xs text-text-secondary/70">{getStatusText()}</span>
      </div>

      {isExpanded && (
        <div className="mt-2 space-y-2 text-xs text-text-secondary/80">
          {toolCall.args && Object.keys(toolCall.args).length > 0 && (
            <div>
              <div className="font-medium mb-1">Arguments:</div>
              <div className="bg-bg-secondary rounded px-2 py-1 font-mono text-[11px]">
                {JSON.stringify(toolCall.args, null, 2)}
              </div>
            </div>
          )}

          {toolCall.status === 'calling' && (
            <div className="text-text-secondary/60 italic">
              Waiting for tool response...
            </div>
          )}

          {toolCall.status === 'completed' && toolCall.result && (
            <div>
              <div className="font-medium mb-1">Result:</div>
              <div className="bg-bg-secondary rounded px-2 py-1.5 max-h-32 overflow-y-auto text-[11px] whitespace-pre-wrap">
                {toolCall.result}
              </div>
            </div>
          )}

          {toolCall.status === 'error' && toolCall.error && (
            <div>
              <div className="font-medium mb-1 text-red-500">Error:</div>
              <div className="bg-red-500/10 border border-red-500/20 rounded px-2 py-1.5 text-[11px] text-red-500">
                {toolCall.error}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

