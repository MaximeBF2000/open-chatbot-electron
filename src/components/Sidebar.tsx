import React from 'react'
import type { ConversationSummary } from '../types'
import { Settings } from './Settings'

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
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (days === 0) return 'Today'
    if (days === 1) return 'Yesterday'
    if (days < 7) return `${days} days ago`
    return date.toLocaleDateString()
  }

  return (
    <div className="w-[280px] h-screen bg-sidebar border-r border-border flex flex-col overflow-hidden">
      <div className="p-4 border-b border-border">
        <button
          className="w-full px-4 py-3 bg-primary text-white border-none rounded-lg text-sm font-medium cursor-pointer flex items-center justify-center gap-2 transition-colors duration-200 hover:bg-primary-hover active:bg-primary-active"
          onClick={onNewConversation}
        >
          <span className="text-lg font-light">+</span>
          New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 scrollbar-thin-sm">
        {loading ? (
          <div className="py-8 px-4 text-center text-text-secondary text-sm">
            Loading conversations...
          </div>
        ) : conversations.length === 0 ? (
          <div className="py-8 px-4 text-center text-text-secondary text-sm">
            <p>No conversations yet</p>
            <p className="text-xs mt-2 text-text-tertiary">
              Start a new chat to begin
            </p>
          </div>
        ) : (
          conversations.map(conv => (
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

      <Settings />
    </div>
  )
}
