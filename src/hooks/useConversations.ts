import { useState, useEffect, useCallback } from 'react'
import type { Conversation, ConversationSummary } from '../types'

export function useConversations() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadConversations = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await window.electronAPI.getConversations()
      setConversations(data)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load conversations'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadConversations()
  }, [loadConversations])

  const createConversation = useCallback(async (): Promise<string> => {
    const newConversation: Conversation = {
      id: crypto.randomUUID(),
      title: 'New Conversation',
      model: null,
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    await window.electronAPI.saveConversation(newConversation)
    await loadConversations()
    return newConversation.id
  }, [loadConversations])

  const deleteConversation = useCallback(
    async (id: string) => {
      await window.electronAPI.deleteConversation(id)
      await loadConversations()
    },
    [loadConversations]
  )

  const renameConversation = useCallback(
    async (id: string, newTitle: string) => {
      try {
        // Get the full conversation
        const conversation = await window.electronAPI.getConversation(id)
        if (!conversation) {
          throw new Error('Conversation not found')
        }

        // Update the title
        const updatedConversation: Conversation = {
          ...conversation,
          title: newTitle.trim() || conversation.title,
          updatedAt: new Date().toISOString()
        }

        // Save the updated conversation
        const result = await window.electronAPI.saveConversation(updatedConversation)
        if (!result.success) {
          throw new Error(result.error || 'Failed to rename conversation')
        }

        // Refresh the conversations list
        await loadConversations()
      } catch (err) {
        console.error('Error renaming conversation:', err)
        throw err
      }
    },
    [loadConversations]
  )

  return {
    conversations,
    loading,
    error,
    createConversation,
    deleteConversation,
    renameConversation,
    refreshConversations: loadConversations
  }
}
