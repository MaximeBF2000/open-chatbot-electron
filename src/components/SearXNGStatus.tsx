import { useState, useEffect } from 'react'
import { cn } from '@/utils/cn'

interface SearXNGState {
  status: string
  dockerAvailable: boolean
  searxngRunning: boolean
  error?: string
}

export function SearXNGStatus() {
  const [state, setState] = useState<SearXNGState>({
    status: 'checking',
    dockerAvailable: false,
    searxngRunning: false
  })
  const [isLoading, setIsLoading] = useState(false)

  // Load initial status
  useEffect(() => {
    loadStatus()

    // Subscribe to status updates
    const unsubscribe = window.electronAPI.onSearXNGStatusUpdate(setState)

    return () => {
      unsubscribe()
    }
  }, [])

  const loadStatus = async () => {
    try {
      const status = await window.electronAPI.getSearXNGStatus()
      setState(status)
    } catch (error) {
      console.error('Failed to load SearXNG status:', error)
    }
  }

  const handleStart = async () => {
    setIsLoading(true)
    try {
      const result = await window.electronAPI.startSearXNG()
      if (!result.success) {
        alert(`Failed to start SearXNG: ${result.error}`)
      }
      // Status will update via the subscription
    } catch (error) {
      alert(`Error: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setIsLoading(false)
    }
  }

  const handleStop = async () => {
    setIsLoading(true)
    try {
      await window.electronAPI.stopSearXNG()
      // Status will update via the subscription
    } catch (error) {
      alert(`Error: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setIsLoading(false)
    }
  }

  // Don't show anything if everything is working
  if (state.status === 'running' && state.searxngRunning) {
    return null
  }

  // Determine status message and color
  let statusMessage = ''
  let statusColor = ''
  let showAction = false
  let actionLabel = ''
  let onAction: (() => void) | null = null

  if (!state.dockerAvailable) {
    statusMessage = 'Docker is not installed or not running'
    statusColor = 'bg-yellow-500/10 border-yellow-500/20 text-yellow-600 dark:text-yellow-400'
    showAction = false
  } else if (state.status === 'running' && state.searxngRunning) {
    // This case is handled above, but keeping for completeness
    return null
  } else if (state.status === 'starting') {
    statusMessage = 'Starting SearXNG...'
    statusColor = 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400'
    showAction = false
  } else if (state.status === 'error' || state.status === 'unavailable') {
    statusMessage = state.error || 'SearXNG is not available'
    statusColor = 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
    showAction = true
    actionLabel = 'Start SearXNG'
    onAction = handleStart
  } else if (state.status === 'checking') {
    statusMessage = 'Checking SearXNG status...'
    statusColor = 'bg-gray-500/10 border-gray-500/20 text-gray-600 dark:text-gray-400'
    showAction = false
  }

  return (
    <div
      className={cn(
        'mx-4 mb-4 p-3 rounded-lg border text-sm',
        statusColor
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="font-medium mb-1">Web Search Status</div>
          <div className="text-xs opacity-90">{statusMessage}</div>
          {!state.dockerAvailable && (
            <div className="text-xs mt-2 opacity-75">
              To enable web search, please install{' '}
              <a
                href="https://www.docker.com/get-started"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:opacity-100"
              >
                Docker Desktop
              </a>
              {' '}and restart the app.
            </div>
          )}
        </div>
        {showAction && onAction && (
          <button
            onClick={onAction}
            disabled={isLoading}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded border transition-colors',
              'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600',
              'hover:bg-gray-50 dark:hover:bg-gray-700',
              'disabled:opacity-50 disabled:cursor-not-allowed'
            )}
          >
            {isLoading ? 'Starting...' : actionLabel}
          </button>
        )}
      </div>
    </div>
  )
}

