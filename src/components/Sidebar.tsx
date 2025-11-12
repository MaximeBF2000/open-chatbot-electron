import React from 'react'
import type { ConversationSummary } from '../types'
import { Settings } from './Settings'
import './Sidebar.css'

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
    <div className="sidebar">
      <div className="sidebar-header">
        <button className="new-chat-button" onClick={onNewConversation}>
          <span className="new-chat-icon">+</span>
          New Chat
        </button>
      </div>

      <div className="conversations-list">
        {loading ? (
          <div className="loading-state">Loading conversations...</div>
        ) : conversations.length === 0 ? (
          <div className="empty-state">
            <p>No conversations yet</p>
            <p className="empty-state-hint">Start a new chat to begin</p>
          </div>
        ) : (
          conversations.map(conv => (
            <div
              key={conv.id}
              className={`conversation-item ${
                currentConversationId === conv.id ? 'active' : ''
              }`}
              onClick={() => onSelectConversation(conv.id)}
            >
              <div className="conversation-content">
                <div className="conversation-title">{conv.title}</div>
                <div className="conversation-date">
                  {formatDate(conv.updatedAt)}
                </div>
              </div>
              <button
                className="delete-button"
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
