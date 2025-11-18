import { useEffect, useState } from 'react'
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react'
import { cn } from '../utils/cn'

export type ToastType = 'info' | 'alert' | 'error' | 'success'

export interface ToastConfig {
  duration?: number
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
}

export interface Toast {
  id: string
  message: string
  type: ToastType
  config?: ToastConfig
}

interface ToastItemProps {
  toast: Toast
  onRemove: (id: string) => void
}

const toastIcons = {
  success: CheckCircle,
  error: AlertCircle,
  alert: AlertTriangle,
  info: Info
}

const toastStyles = {
  success: {
    bg: 'bg-green-50 dark:bg-green-950',
    border: 'border-green-200 dark:border-green-800',
    text: 'text-green-800 dark:text-green-100',
    icon: 'text-green-600 dark:text-green-400'
  },
  error: {
    bg: 'bg-red-50 dark:bg-red-950',
    border: 'border-red-200 dark:border-red-800',
    text: 'text-red-800 dark:text-red-100',
    icon: 'text-red-600 dark:text-red-400'
  },
  alert: {
    bg: 'bg-yellow-50 dark:bg-yellow-950',
    border: 'border-yellow-200 dark:border-yellow-800',
    text: 'text-yellow-800 dark:text-yellow-100',
    icon: 'text-yellow-600 dark:text-yellow-400'
  },
  info: {
    bg: 'bg-blue-50 dark:bg-blue-950',
    border: 'border-blue-200 dark:border-blue-800',
    text: 'text-blue-800 dark:text-blue-100',
    icon: 'text-blue-600 dark:text-blue-400'
  }
}

export function ToastItem({ toast, onRemove }: ToastItemProps) {
  const [isVisible, setIsVisible] = useState(false)
  const [isRemoving, setIsRemoving] = useState(false)
  const duration = toast.config?.duration ?? 5000

  useEffect(() => {
    // Trigger entrance animation
    setTimeout(() => setIsVisible(true), 10)

    // Auto-remove after duration
    if (duration > 0) {
      const timer = setTimeout(() => {
        handleRemove()
      }, duration)

      return () => clearTimeout(timer)
    }
  }, [duration])

  const handleRemove = () => {
    setIsRemoving(true)
    setTimeout(() => {
      onRemove(toast.id)
    }, 300) // Wait for exit animation
  }

  const Icon = toastIcons[toast.type]
  const styles = toastStyles[toast.type]

  return (
    <div
      className={cn(
        'min-w-[300px] max-w-[500px] rounded-lg border shadow-lg p-4 flex items-start gap-3 transition-all duration-300',
        styles.bg,
        styles.border,
        isVisible && !isRemoving
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 translate-y-2',
        isRemoving && 'translate-x-full opacity-0'
      )}
      role="alert"
    >
      <Icon
        className={cn('w-5 h-5 shrink-0 mt-0.5', styles.icon)}
        aria-hidden="true"
      />
      <div className="flex-1 min-w-0">
        <p className={cn('text-sm font-medium', styles.text)}>
          {toast.message}
        </p>
      </div>
      <button
        onClick={handleRemove}
        className={cn(
          'shrink-0 w-5 h-5 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors',
          styles.text
        )}
        aria-label="Close toast"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}

interface ToastContainerProps {
  toasts: Toast[]
  onRemove: (id: string) => void
  position?: ToastConfig['position']
}

export function ToastContainer({
  toasts,
  onRemove,
  position = 'top-right'
}: ToastContainerProps) {
  const positionClasses = {
    'top-right': 'top-4 right-4',
    'top-left': 'top-4 left-4',
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4'
  }

  if (toasts.length === 0) return null

  return (
    <div
      className={cn(
        'fixed z-9999 flex flex-col gap-2 pointer-events-none',
        positionClasses[position]
      )}
    >
      {toasts.map(toast => (
        <div key={toast.id} className="pointer-events-auto">
          <ToastItem toast={toast} onRemove={onRemove} />
        </div>
      ))}
    </div>
  )
}
