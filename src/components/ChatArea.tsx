import { useEffect, useRef, useState, useCallback } from 'react'
import { Message } from './Message'
import { MessageInput } from './MessageInput'
import { SearchBox } from './SearchBox'
import { countMatches } from '../utils/highlightText'
import type { Message as MessageType } from '../types'

interface ChatAreaProps {
  messages: MessageType[]
  onSendMessage: (content: string) => void
  onEditMessage: (messageId: string, content: string) => void
  onRegenerateResponse: (messageId: string) => void
  isLoading?: boolean
  isStreaming?: boolean
  onStopStream?: () => void
}

export function ChatArea({
  messages,
  onSendMessage,
  onEditMessage,
  onRegenerateResponse,
  isLoading = false,
  isStreaming = false,
  onStopStream
}: ChatAreaProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentMatchIndex, setCurrentMatchIndex] = useState<number | null>(
    null
  )
  const [totalMatches, setTotalMatches] = useState(0)
  const [messageMatchIndices, setMessageMatchIndices] = useState<
    Map<string, number>
  >(new Map())

  // Calculate total matches and match indices per message
  useEffect(() => {
    if (!searchQuery.trim()) {
      setTotalMatches(0)
      setCurrentMatchIndex(null)
      setMessageMatchIndices(new Map())
      return
    }

    let total = 0
    const indices = new Map<string, number>()

    messages.forEach(message => {
      const count = countMatches(message.content, searchQuery)
      if (count > 0) {
        indices.set(message.id, total)
        total += count
      }
    })

    setTotalMatches(total)
    setMessageMatchIndices(indices)

    // Reset to first match when search query changes
    if (total > 0) {
      setCurrentMatchIndex(0)
    } else {
      setCurrentMatchIndex(null)
    }
  }, [searchQuery, messages])

  // Scroll to active match
  useEffect(() => {
    if (currentMatchIndex === null || !searchQuery.trim()) return
    if (!messagesContainerRef.current) return

    // Find the message containing the active match
    let matchCount = 0
    let targetMessageId: string | null = null

    for (const message of messages) {
      const count = countMatches(message.content, searchQuery)
      if (count > 0) {
        if (
          currentMatchIndex >= matchCount &&
          currentMatchIndex < matchCount + count
        ) {
          targetMessageId = message.id
          break
        }
        matchCount += count
      }
    }

    if (!targetMessageId) return

    // Wait for highlights to be applied (especially for markdown content)
    // Use multiple animation frames to ensure DOM is fully updated
    const scrollToMatch = () => {
      if (!messagesContainerRef.current) return

      const scrollContainer = messagesContainerRef.current

      // Find the message element
      const messageElement = document.querySelector(
        `[data-message-id="${targetMessageId}"]`
      ) as HTMLElement

      if (!messageElement) return

      // Try to find the active match element
      // First try to find by active class, then by data attribute
      let activeMatch = messageElement.querySelector(
        `.search-match-active`
      ) as HTMLElement

      if (!activeMatch) {
        activeMatch = messageElement.querySelector(
          `[data-match-index="${currentMatchIndex}"]`
        ) as HTMLElement
      }

      // Fallback to message element if match not found
      const targetElement = activeMatch || messageElement

      if (!targetElement) return

      // Get container and element positions using getBoundingClientRect
      const containerRect = scrollContainer.getBoundingClientRect()
      const elementRect = targetElement.getBoundingClientRect()

      const containerHeight = containerRect.height
      const containerTop = containerRect.top
      const currentScrollTop = scrollContainer.scrollTop

      // Calculate element's absolute position in the scrollable content
      // elementRect.top is relative to viewport, containerRect.top is also relative to viewport
      // The difference gives us the element's position relative to the container's visible area
      // Adding currentScrollTop gives us the absolute position in the scrollable content
      const elementTopInContent =
        elementRect.top - containerTop + currentScrollTop
      const elementHeight = elementRect.height
      const elementCenterInContent = elementTopInContent + elementHeight / 2

      // Calculate desired scroll position to center the element
      const viewportCenter = containerHeight / 2
      const desiredScrollTop = elementCenterInContent - viewportCenter

      // Clamp to valid scroll range
      const maxScrollTop = Math.max(
        0,
        scrollContainer.scrollHeight - containerHeight
      )

      // Handle edge cases: if element is at the very top or bottom of content
      const padding = 20 // pixels of padding from edges
      let finalScrollTop: number

      // Check if element is at or near the bottom of the scrollable content
      const elementBottomInContent = elementTopInContent + elementHeight
      const contentBottom = scrollContainer.scrollHeight
      const isNearBottom = elementBottomInContent >= contentBottom - padding

      // If element is at the bottom, scroll to show it at the bottom with padding
      if (isNearBottom) {
        // Calculate scroll position to show element at bottom with padding
        // We want the bottom of the element to be visible with some padding
        const targetScroll = elementBottomInContent - containerHeight + padding
        // Use maxScrollTop to ensure we scroll to the bottom if element is beyond viewport
        finalScrollTop = Math.max(0, Math.min(targetScroll, maxScrollTop))
        // If we're at the very bottom, ensure we scroll to max
        if (elementBottomInContent >= contentBottom) {
          finalScrollTop = maxScrollTop
        }
      }
      // If element is near the top of the content (within first viewport)
      else if (elementTopInContent < containerHeight) {
        // Show element near top with padding, but don't scroll past top
        finalScrollTop = Math.max(0, elementTopInContent - padding)
      }
      // Otherwise, try to center the element
      else {
        finalScrollTop = Math.max(0, Math.min(desiredScrollTop, maxScrollTop))
      }

      // Scroll to center the match
      scrollContainer.scrollTo({
        top: finalScrollTop,
        behavior: 'smooth'
      })
    }

    // Wait a bit for highlights to be applied, especially for markdown
    // Use requestAnimationFrame multiple times to ensure DOM updates are complete
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        // Additional small delay to ensure markdown highlighting is complete
        setTimeout(scrollToMatch, 50)
      })
    })
  }, [currentMatchIndex, searchQuery, messages])

  // Reset to first match when search box opens
  useEffect(() => {
    if (isSearchOpen && searchQuery && totalMatches > 0) {
      setCurrentMatchIndex(0)
    }
  }, [isSearchOpen, searchQuery, totalMatches])

  // Handle keyboard shortcut (Cmd+F / Ctrl+F)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
        e.preventDefault()
        setIsSearchOpen(true)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query)
  }, [])

  const handleNavigate = useCallback(
    (direction: 'next' | 'prev') => {
      if (totalMatches === 0) return

      setCurrentMatchIndex(prev => {
        if (prev === null) return 0

        if (direction === 'next') {
          return (prev + 1) % totalMatches
        } else {
          return prev === 0 ? totalMatches - 1 : prev - 1
        }
      })
    },
    [totalMatches]
  )

  const handleCloseSearch = useCallback(() => {
    setIsSearchOpen(false)
    // Keep searchQuery so it's preserved when reopening
    setCurrentMatchIndex(null)
  }, [])

  const handleMatchFound = useCallback(
    (_messageId: string, _matchCount: number) => {
      // This callback is used by Message components to report match counts
      // The actual counting is done in the useEffect above
    },
    []
  )

  useEffect(() => {
    // Auto-scroll to bottom when new messages arrive (only if search is not active)
    if (!isSearchOpen && !searchQuery) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isStreaming, isSearchOpen, searchQuery])

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden bg-bg relative">
      <SearchBox
        isOpen={isSearchOpen}
        onClose={handleCloseSearch}
        onSearch={handleSearch}
        onNavigate={handleNavigate}
        currentMatch={currentMatchIndex !== null ? currentMatchIndex + 1 : 0}
        totalMatches={totalMatches}
        searchQuery={searchQuery}
      />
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
            {messages.map(message => {
              const matchStartIndex = messageMatchIndices.get(message.id) ?? 0
              return (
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
                  searchQuery={isSearchOpen ? searchQuery : ''}
                  activeMatchIndex={isSearchOpen ? currentMatchIndex : null}
                  matchStartIndex={matchStartIndex}
                  onMatchFound={handleMatchFound}
                />
              )
            })}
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
        isStreaming={isStreaming}
        onStop={onStopStream}
      />
    </div>
  )
}
