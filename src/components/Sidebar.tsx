import { useState, useEffect } from 'react'
import { Search, X } from 'lucide-react'
import type { ConversationSummary } from '../types'
import { SettingsMenu } from './SettingsMenu'

interface SidebarProps {
  conversations: ConversationSummary[]
  currentConversationId: string | null
  onSelectConversation: (id: string) => void
  onNewConversation: () => void
  onDeleteConversation: (id: string) => void
  loading?: boolean
}

export function Sidebar({
  conversations,
  currentConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  loading = false
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [filteredConversations, setFilteredConversations] = useState<ConversationSummary[]>(conversations)
  const [searchLoading, setSearchLoading] = useState(false)

  // Update filtered conversations when conversations change (if not searching)
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredConversations(conversations)
    }
  }, [conversations, searchQuery])

  // Search conversations when query changes
  useEffect(() => {
    const searchConversations = async () => {
      const query = searchQuery.trim()
      
      if (!query) {
        // If no query, show all conversations (handled by first useEffect, but set here too for consistency)
        setFilteredConversations(conversations)
        return
      }

      setSearchLoading(true)
      try {
        const results = await window.electronAPI.searchConversations(query)
        setFilteredConversations(results)
      } catch (error) {
        console.error('Error searching conversations:', error)
        // On error, show empty results
        setFilteredConversations([])
      } finally {
        setSearchLoading(false)
      }
    }

    // Debounce search
    const timeoutId = setTimeout(searchConversations, 300)
    return () => clearTimeout(timeoutId)
  }, [searchQuery, conversations])

  const handleClearSearch = () => {
    setSearchQuery('')
  }

  return (
    <div className="w-[280px] h-screen bg-sidebar border-r border-border flex flex-col overflow-hidden">
      <div className="p-4 border-b border-border space-y-3">
        <button
          className="w-full px-4 py-3 bg-primary text-white border-none rounded-lg text-sm font-medium cursor-pointer flex items-center justify-center gap-2 transition-colors duration-200 hover:bg-primary-hover active:bg-primary-active"
          onClick={onNewConversation}
        >
          <span className="text-lg font-light">+</span>
          New Chat
        </button>
        
        {/* Search input */}
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 transform -translate-y-1/2 text-text-secondary pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            className="w-full pl-9 pr-8 py-2 bg-bg border border-border rounded-lg text-sm text-text placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />
          {searchQuery && (
            <button
              onClick={handleClearSearch}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 rounded hover:bg-hover transition-colors"
              title="Clear search"
            >
              <X size={14} className="text-text-secondary" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 scrollbar-thin-sm">
        {loading || searchLoading ? (
          <div className="py-8 px-4 text-center text-text-secondary text-sm">
            {searchLoading ? 'Searching...' : 'Loading conversations...'}
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="py-8 px-4 text-center text-text-secondary text-sm">
            {searchQuery ? (
              <>
                <p>No conversations found</p>
                <p className="text-xs mt-2 text-text-tertiary">
                  Try a different search term
                </p>
              </>
            ) : (
              <>
                <p>No conversations yet</p>
                <p className="text-xs mt-2 text-text-tertiary">
                  Start a new chat to begin
                </p>
              </>
            )}
          </div>
        ) : (
          filteredConversations.map(conv => (
            <div
              key={conv.id}
              className={`group p-3 mb-1 rounded-lg cursor-pointer flex items-center justify-between transition-colors duration-150 relative ${
                currentConversationId === conv.id
                  ? 'bg-active'
                  : 'hover:bg-hover'
              }`}
              onClick={() => onSelectConversation(conv.id)}
            >
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-text overflow-hidden text-ellipsis whitespace-nowrap">
                  {conv.title}
                </div>
              </div>
              <button
                className="opacity-0 w-6 h-6 border-none bg-transparent text-text-secondary text-xl cursor-pointer flex items-center justify-center rounded transition-all duration-150 shrink-0 hover:bg-danger hover:text-white group-hover:opacity-100"
                onClick={e => {
                  e.stopPropagation()
                  if (window.confirm('Delete this conversation?')) {
                    onDeleteConversation(conv.id)
                  }
                }}
                title="Delete conversation"
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>

      <SettingsMenu />
    </div>
  )
}
