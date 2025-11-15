import React, { useState, useMemo } from 'react'
import { Pencil, RotateCw } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import type { Message as MessageType } from '../types'
import { parseMessageContent } from '../utils/messageParser'
import { ThoughtsSection } from './ThoughtsSection'

interface MessageProps {
  message: MessageType
  onEdit?: (messageId: string, newContent: string) => void
  onRegenerate?: (messageId: string) => void
  isStreaming?: boolean
}

export function Message({
  message,
  onEdit,
  onRegenerate,
  isStreaming = false
}: MessageProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState(message.content)
  const isUser = message.role === 'user'

  // Parse message content to separate thoughts from main content (only for assistant messages)
  const parsedContent = useMemo(() => {
    if (isUser) {
      // For user messages, no parsing needed
      return {
        mainContent: message.content,
        thoughts: [],
        hasThoughts: false
      }
    }
    // For assistant messages, parse to extract thoughts
    return parseMessageContent(message.content)
  }, [message.content, isUser])

  // Update editContent when message content changes (e.g., after save)
  React.useEffect(() => {
    if (!isEditing) {
      setEditContent(message.content)
    }
  }, [message.content, isEditing])

  const handleEdit = () => {
    if (isEditing) {
      // Save the edit
      if (onEdit) {
        onEdit(message.id, editContent)
      }
      setIsEditing(false)
    } else {
      // Start editing
      setIsEditing(true)
    }
  }

  const handleCancel = () => {
    setEditContent(message.content)
    setIsEditing(false)
  }

  const formatContent = (content: string) => {
    // For user messages, keep simple text formatting
    if (isUser) {
      return content.split('\n').map((line, i) => (
        <React.Fragment key={i}>
          {line}
          {i < content.split('\n').length - 1 && <br />}
        </React.Fragment>
      ))
    }
    // For assistant messages, use markdown
    return <ReactMarkdown>{content}</ReactMarkdown>
  }

  return (
    <div
      className={`flex w-full px-5 box-border ${
        isUser ? 'justify-end' : 'justify-center'
      } ${!isUser ? 'py-0.5' : 'py-1'}`}
    >
      <div
        className={`inline-flex flex-col group ${
          isUser ? 'items-end' : 'items-start'
        } max-w-[70%] min-w-[120px] relative ${!isUser ? 'w-[70%] p-0' : ''}`}
      >
        <div
          className={`inline-flex flex-col w-full relative break-words ${
            isUser
              ? 'bg-gradient-to-br from-primary to-primary-hover text-white rounded-[18px_18px_4px_18px] px-3.5 py-2.5 shadow-sm dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)]'
              : 'bg-transparent text-text rounded-none p-0 shadow-none w-full'
          }`}
        >
          {isEditing && isUser ? (
            <div className="flex flex-col gap-2 w-full">
              <textarea
                value={editContent}
                onChange={e => setEditContent(e.target.value)}
                className="w-full min-h-[100px] px-3 py-3 border border-border rounded-xl text-[15px] resize-y outline-none bg-bg text-text focus:border-primary focus:shadow-[0_0_0_3px_rgba(0,122,255,0.1)] dark:focus:shadow-[0_0_0_3px_rgba(10,132,255,0.2)]"
                autoFocus
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    handleEdit()
                  } else if (e.key === 'Escape') {
                    handleCancel()
                  }
                }}
              />
              <div className="flex gap-2 justify-end">
                <button
                  onClick={handleEdit}
                  className="px-4 py-1.5 border-none rounded-lg text-[13px] font-medium cursor-pointer transition-all duration-150 bg-primary text-white hover:bg-primary-hover"
                >
                  Save
                </button>
                <button
                  onClick={handleCancel}
                  className="px-4 py-1.5 border-none rounded-lg text-[13px] font-medium cursor-pointer transition-all duration-150 bg-border text-text hover:bg-hover"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-w-0">
              {!isUser && parsedContent.hasThoughts && (
                <ThoughtsSection thoughts={parsedContent.thoughts} />
              )}
              <div
                className={`text-[15px] leading-normal break-words ${
                  isUser ? 'text-white whitespace-pre-wrap' : 'text-text'
                }`}
              >
                {isUser ? (
                  formatContent(message.content)
                ) : (
                  <div className="prose prose-lg dark:prose-invert max-w-none prose-headings:mt-4 prose-headings:mb-2 prose-p:my-2 prose-p:first:mt-0 prose-p:last:mb-0 prose-code:text-text prose-code:bg-bg-secondary prose-pre:bg-bg-secondary prose-pre:text-text prose-a:text-primary prose-blockquote:text-text-secondary prose-blockquote:border-l-border prose-th:bg-bg-secondary prose-th:text-text prose-td:text-text prose-strong:text-text">
                    {formatContent(parsedContent.mainContent)}
                  </div>
                )}
              </div>
              {isStreaming && (
                <div className="flex gap-1 mt-2 items-center">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isUser ? 'bg-white/80' : 'bg-text-secondary'
                    }`}
                    style={{
                      animationDelay: '0s',
                      animation: 'pulse 1.4s ease-in-out infinite'
                    }}
                  ></span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isUser ? 'bg-white/80' : 'bg-text-secondary'
                    }`}
                    style={{
                      animationDelay: '0.2s',
                      animation: 'pulse 1.4s ease-in-out infinite'
                    }}
                  ></span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isUser ? 'bg-white/80' : 'bg-text-secondary'
                    }`}
                    style={{
                      animationDelay: '0.4s',
                      animation: 'pulse 1.4s ease-in-out infinite'
                    }}
                  ></span>
                </div>
              )}
            </div>
          )}
        </div>

        {!isEditing && (
          <div
            className={`flex gap-1 mt-2 opacity-0 transition-opacity duration-200 items-center ${
              isUser ? 'self-end' : 'self-start'
            } group-hover:opacity-100`}
          >
            {isUser && onEdit && (
              <button
                className="bg-transparent border-none cursor-pointer px-1.5 py-1 rounded-md transition-all duration-150 flex items-center justify-center opacity-70 text-white/90 hover:bg-white/20 hover:opacity-100"
                onClick={handleEdit}
                title="Edit message"
                aria-label="Edit message"
              >
                <Pencil size={14} className="text-current dark:text-current" />
              </button>
            )}
            {!isUser && onRegenerate && (
              <button
                className="bg-transparent border-none cursor-pointer px-1.5 py-1 rounded-md transition-all duration-150 flex items-center justify-center opacity-70 text-text-secondary hover:bg-hover hover:opacity-100"
                onClick={() => onRegenerate(message.id)}
                title="Regenerate response"
                aria-label="Regenerate response"
              >
                <RotateCw
                  size={14}
                  className="text-current dark:text-current"
                />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
