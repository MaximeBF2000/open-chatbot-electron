import React, { createContext, useContext, useState, useCallback } from 'react'
import { ToastItem } from '../components/Toast'
import type { Toast, ToastType, ToastConfig } from '../components/Toast'

interface ToastContextType {
  showToast: (message: string, type: ToastType, config?: ToastConfig) => void
  toast: {
    info: (message: string, config?: ToastConfig) => void
    alert: (message: string, config?: ToastConfig) => void
    error: (message: string, config?: ToastConfig) => void
    success: (message: string, config?: ToastConfig) => void
  }
}

const ToastContext = createContext<ToastContextType | undefined>(undefined)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(toast => toast.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, type: ToastType, config?: ToastConfig) => {
      const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      const newToast: Toast = {
        id,
        message,
        type,
        config
      }

      setToasts(prev => [...prev, newToast])
    },
    []
  )

  const toast = {
    info: (message: string, config?: ToastConfig) =>
      showToast(message, 'info', config),
    alert: (message: string, config?: ToastConfig) =>
      showToast(message, 'alert', config),
    error: (message: string, config?: ToastConfig) =>
      showToast(message, 'error', config),
    success: (message: string, config?: ToastConfig) =>
      showToast(message, 'success', config)
  }

  return (
    <ToastContext.Provider value={{ showToast, toast }}>
      {children}
      {toasts.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-[9999]">
          {['top-right', 'top-left', 'bottom-right', 'bottom-left'].map(pos => {
            const toastsAtPosition = toasts.filter(
              t => (t.config?.position ?? 'top-right') === pos
            )
            if (toastsAtPosition.length === 0) return null
            return (
              <div
                key={pos}
                className={`fixed ${
                  pos === 'top-right'
                    ? 'top-4 right-4'
                    : pos === 'top-left'
                      ? 'top-4 left-4'
                      : pos === 'bottom-right'
                        ? 'bottom-4 right-4'
                        : 'bottom-4 left-4'
                } flex flex-col gap-2`}
              >
                {toastsAtPosition.map(toastItem => (
                  <div key={toastItem.id} className="pointer-events-auto">
                    <ToastItem toast={toastItem} onRemove={removeToast} />
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (context === undefined) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return context
}

