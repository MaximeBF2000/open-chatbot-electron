import React, { useState, useMemo, useEffect, useRef } from 'react'
import { Pencil, RotateCw, Check, X } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'
import type { Message as MessageType } from '../types'
// import { Thought } from './Thought'
import { CodeBlock } from './CodeBlock'
import { highlightText, countMatches } from '../utils/highlightText'

interface MessageProps {
  message: MessageType
  onEdit?: (messageId: string, newContent: string) => void
  onRegenerate?: (messageId: string) => void
  isStreaming?: boolean
  searchQuery?: string
  activeMatchIndex?: number | null
  matchStartIndex?: number
  onMatchFound?: (messageId: string, matchCount: number) => void
}

export function Message({
  message,
  onEdit,
  onRegenerate,
  isStreaming = false,
  searchQuery = '',
  activeMatchIndex = null,
  matchStartIndex = 0,
  onMatchFound
}: MessageProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState(message.content)
  const isUser = message.role === 'user'
  const messageRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  // Count matches in this message
  const matchCount = searchQuery
    ? countMatches(message.content, searchQuery)
    : 0

  // Notify parent of match count
  useEffect(() => {
    if (onMatchFound && matchCount > 0) {
      onMatchFound(message.id, matchCount)
    }
  }, [matchCount, message.id, onMatchFound])

  // Highlight matches in markdown content (assistant messages)
  useEffect(() => {
    if (isUser || !contentRef.current) {
      // For user messages, highlights are handled in formatContent
      return
    }

    const container = contentRef.current
    if (!container) return

    // Helper function to remove all highlights
    const removeHighlights = () => {
      const existingHighlights = container.querySelectorAll('.search-match')
      existingHighlights.forEach(el => {
        const parent = el.parentNode
        if (parent) {
          parent.replaceChild(document.createTextNode(el.textContent || ''), el)
          parent.normalize()
        }
      })
    }

    // If no search query, remove all highlights and return
    if (!searchQuery) {
      // Use requestAnimationFrame to ensure DOM is ready
      requestAnimationFrame(() => {
        removeHighlights()
      })
      return
    }

    const highlightMarkdownMatches = () => {
      // Remove previous highlights
      removeHighlights()

      // Find and highlight text nodes (including code blocks)
      const walker = document.createTreeWalker(
        container,
        NodeFilter.SHOW_TEXT,
        null // Accept all text nodes, including those in code blocks
      )

      const textNodes: Text[] = []
      let node
      while ((node = walker.nextNode())) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent) {
          textNodes.push(node as Text)
        }
      }

      let globalMatchIndex = matchStartIndex

      textNodes.forEach(textNode => {
        const text = textNode.textContent || ''
        const regex = new RegExp(
          `(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`,
          'gi'
        )
        const matches: Array<{ index: number; length: number; text: string }> =
          []
        let match

        while ((match = regex.exec(text)) !== null) {
          matches.push({
            index: match.index,
            length: match[0].length,
            text: match[0]
          })
          if (match.index === regex.lastIndex) {
            regex.lastIndex++
          }
        }

        if (matches.length > 0) {
          // Replace text node with highlighted version
          const fragment = document.createDocumentFragment()
          let lastIndex = 0

          matches.forEach(match => {
            // Add text before match
            if (match.index > lastIndex) {
              fragment.appendChild(
                document.createTextNode(text.substring(lastIndex, match.index))
              )
            }

            // Add highlighted match
            const mark = document.createElement('mark')
            mark.className = 'search-match'
            const isActive =
              activeMatchIndex !== null && globalMatchIndex === activeMatchIndex
            if (isActive) {
              mark.classList.add('search-match-active')
            }
            mark.setAttribute('data-match-index', globalMatchIndex.toString())
            mark.textContent = match.text
            fragment.appendChild(mark)

            globalMatchIndex++
            lastIndex = match.index + match.length
          })

          // Add remaining text
          if (lastIndex < text.length) {
            fragment.appendChild(
              document.createTextNode(text.substring(lastIndex))
            )
          }

          textNode.parentNode?.replaceChild(fragment, textNode)
        }
      })
    }

    // Use a small delay to ensure markdown is rendered
    const timeoutId = setTimeout(highlightMarkdownMatches, 0)
    return () => {
      clearTimeout(timeoutId)
    }
  }, [searchQuery, activeMatchIndex, matchStartIndex, isUser, message.content])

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

  // Check if dark mode is active (reacts to theme changes)
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return document.documentElement.classList.contains('dark-mode')
  })

  React.useEffect(() => {
    // Watch for theme changes
    const observer = new MutationObserver(() => {
      setIsDarkMode(document.documentElement.classList.contains('dark-mode'))
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    })
    return () => observer.disconnect()
  }, [])

  // Custom components for ReactMarkdown
  const markdownComponents: Components = useMemo(
    () => ({
      // Custom code block component with syntax highlighting
      code({ className, children, ...props }) {
        const match = /language-(\w+)/.exec(className || '')
        const language = match ? match[1] : ''
        // Clean the code string: remove trailing newline and any backticks at start/end
        let codeString = String(children).replace(/\n$/, '')
        // Remove backticks if they appear at the beginning or end
        codeString = codeString.replace(/^`+|`+$/g, '').trim()

        // Check if this is inline code by checking if className doesn't have language prefix
        // Inline code typically doesn't have a language class
        const isInline = !className || !className.startsWith('language-')

        // Inline code (backticks)
        if (isInline) {
          return (
            <code
              className="px-1.5 py-0.5 rounded bg-bg-secondary text-text font-mono text-[14px]"
              {...props}
            >
              {children}
            </code>
          )
        }

        // Code block with syntax highlighting
        return (
          <CodeBlock
            code={codeString}
            language={language}
            isDark={isDarkMode}
          />
        )
      },
      // Custom pre component - just pass through since CodeBlock handles its own container
      pre({ children }) {
        // If the child is our CodeBlock (which has its own container), don't wrap it
        // Otherwise, render normally for other pre content
        return <>{children}</>
      }
    }),
    [isDarkMode]
  )

  const formatContent = (content: string) => {
    // For user messages, keep simple text formatting with search highlighting
    if (isUser) {
      if (searchQuery) {
        const lines = content.split('\n')
        let currentMatchIndex = matchStartIndex
        return lines.map((line, i) => {
          const lineMatchCount = countMatches(line, searchQuery)
          const highlighted = highlightText(
            line,
            searchQuery,
            activeMatchIndex,
            currentMatchIndex
          )
          currentMatchIndex += lineMatchCount
          return (
            <React.Fragment key={i}>
              {highlighted}
              {i < lines.length - 1 && <br />}
            </React.Fragment>
          )
        })
      }
      return content.split('\n').map((line, i) => (
        <React.Fragment key={i}>
          {line}
          {i < content.split('\n').length - 1 && <br />}
        </React.Fragment>
      ))
    }
    // For assistant messages, use markdown with custom components
    // Highlighting is done via useEffect on the rendered DOM
    return (
      <ReactMarkdown components={markdownComponents}>{content}</ReactMarkdown>
    )
  }

  return (
    <div
      ref={messageRef}
      className={`flex w-full px-5 box-border ${
        isUser ? 'justify-end' : 'justify-center'
      } ${!isUser ? 'py-0.5' : 'py-1'}`}
      data-message-id={message.id}
    >
      <div
        className={`inline-flex flex-col group ${
          isUser ? 'items-end' : 'items-start'
        } max-w-[70%] min-w-[120px] relative ${!isUser ? 'w-[70%] p-0' : ''}`}
      >
        <div
          className={`inline-flex flex-col w-full relative wrap-break-words ${
            isUser
              ? 'bg-linear-to-br from-primary to-primary-hover text-white rounded-[18px_18px_4px_18px] px-3.5 py-2.5 shadow-sm dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)] overflow-hidden'
              : 'bg-transparent text-text rounded-none p-0 shadow-none w-full'
          }`}
        >
          {isEditing && isUser ? (
            <div className="flex flex-col w-full">
              <textarea
                value={editContent}
                onChange={e => setEditContent(e.target.value)}
                className="message-edit-textarea w-full min-h-[44px] max-h-[200px] text-[15px] resize-none outline-none bg-transparent text-white placeholder:text-white/70 leading-normal wrap-break-words selection:bg-white selection:text-black"
                style={{
                  color: '#ffffff',
                  caretColor: '#ffffff'
                }}
                autoFocus
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    handleEdit()
                  } else if (e.key === 'Escape') {
                    handleCancel()
                  }
                }}
              />
              <div className="flex gap-1.5 justify-end items-center pt-1">
                <button
                  onClick={handleCancel}
                  className="p-1.5 border-none rounded-md cursor-pointer transition-all duration-150 flex items-center justify-center opacity-80 text-white hover:bg-white/20 hover:opacity-100 active:scale-95"
                  title="Cancel (Esc)"
                  aria-label="Cancel editing"
                >
                  <X size={16} className="text-current" />
                </button>
                <button
                  onClick={handleEdit}
                  className="p-1.5 border-none rounded-md cursor-pointer transition-all duration-150 flex items-center justify-center opacity-80 text-white hover:bg-white/20 hover:opacity-100 active:scale-95"
                  title="Save (Cmd/Ctrl+Enter)"
                  aria-label="Save changes"
                >
                  <Check size={16} className="text-current" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-w-0">
              {/* Show thoughts section if we have thoughts or are currently in a thought (streaming) */}
              {/* {!isUser &&
                (parsedContent.hasThoughts || parsedContent.isInThought) && (
                  <Thought
                    thought={parsedContent.thoughts[0]}
                    isStreaming={isStreaming && parsedContent.isInThought}
                  />
                )} */}
              <div
                ref={contentRef}
                className={`text-[15px] leading-normal wrap-break-words ${
                  isUser ? 'text-white whitespace-pre-wrap' : 'text-text'
                }`}
              >
                {isUser ? (
                  formatContent(message.content)
                ) : (
                  <div className="prose prose-lg dark:prose-invert max-w-none prose-headings:mt-4 prose-headings:mb-2 prose-p:my-2 prose-p:first:mt-0 prose-p:last:mb-0 prose-code:text-text prose-code:bg-bg-secondary prose-pre:bg-bg-secondary prose-pre:text-text prose-a:text-primary prose-blockquote:text-text-secondary prose-blockquote:border-l-border prose-th:bg-bg-secondary prose-th:text-text prose-td:text-text prose-strong:text-text">
                    {formatContent(message.content)}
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
