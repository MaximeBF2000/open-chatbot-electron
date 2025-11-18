import React, { useState, useRef, useEffect } from 'react'
import { VoiceInputButton } from './VoiceInputButton'

interface MessageInputProps {
  onSend: (message: string) => void
  disabled?: boolean
  placeholder?: string
  isStreaming?: boolean
  onStop?: () => void
}

export function MessageInput({
  onSend,
  disabled = false,
  placeholder = 'Type your message...',
  isStreaming = false,
  onStop
}: MessageInputProps) {
  const [message, setMessage] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
    }
  }, [message])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (message.trim() && !disabled) {
      onSend(message.trim())
      setMessage('')
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleTranscriptionComplete = (text: string) => {
    setMessage(text)
    // Focus the textarea after setting the message
    if (textareaRef.current) {
      textareaRef.current.focus()
      // Move cursor to end
      const length = text.length
      textareaRef.current.setSelectionRange(length, length)
    }
  }

  return (
    <div className="px-6 py-4 bg-bg border-t border-border">
      <form
        onSubmit={handleSubmit}
        className="flex gap-3 items-start max-w-[900px] mx-auto"
      >
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={message}
            onChange={e => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
            className="w-full min-h-[44px] max-h-[200px] px-4 py-3 pr-12 border border-border rounded-[20px] text-[15px] resize-none outline-none transition-all duration-200 leading-normal bg-bg text-text focus:border-primary focus:shadow-[0_0_0_3px_rgba(0,122,255,0.1)] dark:focus:shadow-[0_0_0_3px_rgba(10,132,255,0.2)] disabled:bg-bg-secondary disabled:cursor-not-allowed"
            rows={1}
          />
          {/* Voice input button positioned at top-right of textarea, stays on first line */}
          <div className="absolute top-3 right-3">
            <VoiceInputButton
              onTranscriptionComplete={handleTranscriptionComplete}
              disabled={disabled}
            />
          </div>
        </div>
        {isStreaming && onStop ? (
          <button
            type="button"
            onClick={onStop}
            className="w-11 h-11 border-none bg-toggle text-text-secondary rounded-[22px] cursor-pointer flex items-center justify-center transition-all duration-200 shrink-0 hover:bg-toggle-hover hover:scale-105 active:scale-95"
            title="Stop generation"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect
                x="4"
                y="4"
                width="12"
                height="12"
                rx="2"
                fill="currentColor"
              />
            </svg>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!message.trim() || disabled}
            className="w-11 h-11 border-none bg-primary text-white rounded-[22px] cursor-pointer flex items-center justify-center transition-all duration-200 shrink-0 hover:bg-primary-hover hover:scale-105 active:scale-95 disabled:bg-toggle disabled:cursor-not-allowed disabled:transform-none"
            title="Send message (Enter)"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M18 2L9 11M18 2L12 18L9 11M18 2L2 8L9 11"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </form>
    </div>
  )
}
