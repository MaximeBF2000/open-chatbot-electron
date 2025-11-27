import { useState, useEffect, useRef } from 'react'
import { Search, X, MoreVertical, Edit2, Trash2, Check } from 'lucide-react'
import type { ConversationSummary } from '../types'
import { SettingsMenu } from './SettingsMenu'
import { SearXNGStatus } from './SearXNGStatus'

interface SidebarProps {
  conversations: ConversationSummary[]
  currentConversationId: string | null
  onSelectConversation: (id: string) => void
  onNewConversation: () => void
  onDeleteConversation: (id: string) => void
  onRenameConversation: (id: string, newTitle: string) => Promise<void>
  loading?: boolean
}

export function Sidebar({
  conversations,
  currentConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onRenameConversation,
  loading = false
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [filteredConversations, setFilteredConversations] =
    useState<ConversationSummary[]>(conversations)
  const [searchLoading, setSearchLoading] = useState(false)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const menuRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const renameInputRef = useRef<HTMLInputElement>(null)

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

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (openMenuId) {
        const menuElement = menuRefs.current.get(openMenuId)
        if (menuElement && !menuElement.contains(event.target as Node)) {
          setOpenMenuId(null)
        }
      }
    }

    if (openMenuId) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [openMenuId])

  // Focus rename input when entering rename mode
  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus()
      renameInputRef.current.select()
    }
  }, [renamingId])

  const handleMenuToggle = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    setOpenMenuId(openMenuId === id ? null : id)
    setDeleteConfirmId(null)
  }

  const handleRenameClick = (
    e: React.MouseEvent,
    conv: ConversationSummary
  ) => {
    e.stopPropagation()
    setOpenMenuId(null)
    setRenamingId(conv.id)
    setRenameValue(conv.title)
  }

  const handleDoubleClick = (conv: ConversationSummary) => {
    // Only allow double-click rename if not already in rename or delete mode
    if (!renamingId && !deleteConfirmId) {
      setOpenMenuId(null)
      setRenamingId(conv.id)
      setRenameValue(conv.title)
    }
  }

  const handleRenameCancel = () => {
    setRenamingId(null)
    setRenameValue('')
  }

  const handleRenameConfirm = async (id: string) => {
    if (renameValue.trim()) {
      try {
        await onRenameConversation(id, renameValue.trim())
        setRenamingId(null)
        setRenameValue('')
      } catch (error) {
        console.error('Failed to rename conversation:', error)
        // Keep rename mode open on error so user can retry
      }
    } else {
      handleRenameCancel()
    }
  }

  const handleDeleteClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    setOpenMenuId(null)
    setDeleteConfirmId(id)
  }

  const handleDeleteConfirm = async (id: string) => {
    await onDeleteConversation(id)
    setDeleteConfirmId(null)
  }

  const handleDeleteCancel = () => {
    setDeleteConfirmId(null)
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
              onClick={() => {
                if (!renamingId && !deleteConfirmId) {
                  onSelectConversation(conv.id)
                }
              }}
              onDoubleClick={() => handleDoubleClick(conv)}
            >
              {renamingId === conv.id ? (
                <div className="flex-1 flex items-center gap-2 min-w-0">
                  <input
                    ref={renameInputRef}
                    type="text"
                    value={renameValue}
                    onChange={e => setRenameValue(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        handleRenameConfirm(conv.id)
                      } else if (e.key === 'Escape') {
                        handleRenameCancel()
                      }
                    }}
                    className="flex-1 px-2 py-1 text-sm font-medium text-text bg-bg border border-border rounded outline-none focus:ring-2 focus:ring-primary focus:border-transparent min-w-0"
                    onClick={e => e.stopPropagation()}
                  />
                  <button
                    onClick={e => {
                      e.stopPropagation()
                      handleRenameConfirm(conv.id)
                    }}
                    className="p-1.5 border-none bg-transparent text-primary cursor-pointer flex items-center justify-center rounded transition-all duration-150 shrink-0 hover:bg-primary/10 active:scale-95"
                    title="Confirm rename"
                  >
                    <Check size={16} className="text-current" />
                  </button>
                  <button
                    onClick={e => {
                      e.stopPropagation()
                      handleRenameCancel()
                    }}
                    className="p-1.5 border-none bg-transparent text-text-secondary cursor-pointer flex items-center justify-center rounded transition-all duration-150 shrink-0 hover:bg-hover active:scale-95"
                    title="Cancel rename"
                  >
                    <X size={16} className="text-current" />
                  </button>
                </div>
              ) : deleteConfirmId === conv.id ? (
                <div className="flex-1 flex items-center gap-2 min-w-0">
                  <div className="flex-1 text-sm font-medium text-text overflow-hidden text-ellipsis whitespace-nowrap">
                    Delete this chat?
                  </div>
                  <button
                    onClick={e => {
                      e.stopPropagation()
                      handleDeleteConfirm(conv.id)
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-white bg-danger border-none rounded cursor-pointer transition-all duration-150 shrink-0 hover:bg-danger/90 active:scale-95"
                  >
                    Delete
                  </button>
                  <button
                    onClick={e => {
                      e.stopPropagation()
                      handleDeleteCancel()
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-text border border-border rounded cursor-pointer transition-all duration-150 shrink-0 hover:bg-hover active:scale-95"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-text overflow-hidden text-ellipsis whitespace-nowrap">
                      {conv.title}
                    </div>
                  </div>
                  <div
                    className="relative shrink-0"
                    ref={el => {
                      if (el) {
                        menuRefs.current.set(conv.id, el)
                      } else {
                        menuRefs.current.delete(conv.id)
                      }
                    }}
                  >
                    <button
                      className="opacity-0 w-6 h-6 border-none bg-transparent text-text-secondary cursor-pointer flex items-center justify-center rounded transition-all duration-150 group-hover:opacity-100 hover:bg-hover"
                      onClick={e => handleMenuToggle(e, conv.id)}
                      title="More options"
                    >
                      <MoreVertical size={16} className="text-current" />
                    </button>
                    {openMenuId === conv.id && (
                      <div className="absolute right-0 top-8 z-50 bg-bg border border-border rounded-lg shadow-lg min-w-[160px]">
                        <button
                          onClick={e => handleRenameClick(e, conv)}
                          className="cursor-pointer w-full px-3 py-2 text-left text-sm text-text hover:bg-hover flex items-center gap-2 transition-colors duration-150"
                        >
                          <Edit2 size={14} className="text-text-secondary" />
                          <span>Rename chat</span>
                        </button>
                        <button
                          onClick={e => handleDeleteClick(e, conv.id)}
                          className="cursor-pointer w-full px-3 py-2 text-left text-sm text-danger hover:bg-hover flex items-center gap-2 transition-colors duration-150"
                        >
                          <Trash2 size={14} className="text-current" />
                          <span>Delete chat</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          ))
        )}
      </div>

      {/* <SearXNGStatus /> */}
      <SettingsMenu />
    </div>
  )
}
