import { useState, useEffect, useRef } from 'react'
import { useLocalStorageState } from '../hooks/useLocalStorageState'
import { useToast } from '../contexts/ToastContext'

interface CustomInstructionsModalProps {
  onClose: () => void
}

export function CustomInstructionsModal({
  onClose
}: CustomInstructionsModalProps) {
  const [customInstructions, setCustomInstructions] =
    useLocalStorageState<string>('openchatbot:customInstructions', '')
  const [localValue, setLocalValue] = useState(customInstructions)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { toast } = useToast()

  useEffect(() => {
    // Focus textarea when modal opens
    if (textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [])

  const handleSave = () => {
    setCustomInstructions(localValue)
    toast.success('Custom instructions saved successfully')
    onClose()
  }

  const handleCancel = () => {
    setLocalValue(customInstructions) // Reset to saved value
    onClose()
  }

  // Handle Escape key to close
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCancel()
      }
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [])

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      onClick={e => {
        if (e.target === e.currentTarget) {
          handleCancel()
        }
      }}
    >
      <div
        className="bg-bg border border-border rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col m-4"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-xl font-semibold text-text">
            Custom Instructions
          </h2>
          <button
            onClick={handleCancel}
            className="text-text-secondary hover:text-text text-2xl leading-none w-8 h-8 flex items-center justify-center rounded hover:bg-hover transition-colors"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="space-y-2">
            <p className="text-sm text-text-secondary">
              Custom instructions help personalize your AI assistant. These
              instructions will be included in every conversation to guide how
              the AI responds.
            </p>
            <p className="text-sm text-text-tertiary">
              For example, you could specify your preferred communication style,
              areas of expertise, or any specific guidelines you want the AI to
              follow.
            </p>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="custom-instructions"
              className="block text-sm font-medium text-text"
            >
              Instructions
            </label>
            <textarea
              id="custom-instructions"
              ref={textareaRef}
              value={localValue}
              onChange={e => setLocalValue(e.target.value)}
              placeholder="Enter your custom instructions here...&#10;&#10;Example:&#10;You are a helpful assistant. Always respond in a friendly and concise manner. When discussing technical topics, provide code examples when relevant."
              className="w-full h-64 px-4 py-3 border border-border rounded-lg bg-bg text-text text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all placeholder:text-text-secondary"
              style={{ minHeight: '256px' }}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3">
          <button
            onClick={handleCancel}
            className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text bg-transparent hover:bg-hover rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
