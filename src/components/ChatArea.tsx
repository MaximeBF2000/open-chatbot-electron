import { useEffect, useRef } from 'react'
import { Message } from './Message'
import { MessageInput } from './MessageInput'
import type { Message as MessageType } from '../types'

interface ChatAreaProps {
  messages: MessageType[]
  onSendMessage: (content: string) => void
  onEditMessage: (messageId: string, content: string) => void
  onRegenerateResponse: (messageId: string) => void
  isLoading?: boolean
  isStreaming?: boolean
}

export function ChatArea({
  messages,
  onSendMessage,
  onEditMessage,
  onRegenerateResponse,
  isLoading = false,
  isStreaming = false
}: ChatAreaProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Auto-scroll to bottom when new messages arrive
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreaming])

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden bg-bg">
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden py-3 flex flex-col scrollbar-thin"
        ref={messagesContainerRef}
      >
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full px-12 text-center">
            <div className="text-6xl mb-4 opacity-50">💬</div>
            <h2 className="text-2xl font-semibold text-text m-0 mb-2">
              Start a conversation
            </h2>
            <p className="text-[15px] text-text-secondary m-0 max-w-[400px]">
              Send a message to begin chatting with your AI assistant
            </p>
          </div>
        ) : (
          <>
            {messages.map(message => (
              <Message
                key={message.id}
                message={message}
                onEdit={onEditMessage}
                onRegenerate={onRegenerateResponse}
                isStreaming={
                  isStreaming &&
                  message.id === messages[messages.length - 1]?.id &&
                  message.role === 'assistant'
                }
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      <MessageInput
        onSend={onSendMessage}
        disabled={isLoading || isStreaming}
        placeholder={
          isLoading || isStreaming
            ? 'AI is thinking...'
            : 'Type your message...'
        }
      />
    </div>
  )
}
