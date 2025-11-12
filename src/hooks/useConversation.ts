import { useState, useEffect, useCallback } from 'react'
import type { Conversation, Message } from '../types'

export function useConversation(conversationId: string | null) {
  const [conversation, setConversation] = useState<Conversation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadConversation = useCallback(async () => {
    if (!conversationId) {
      setConversation(null)
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)
      const data = await window.electronAPI.getConversation(conversationId)
      setConversation(data)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load conversation'
      )
    } finally {
      setLoading(false)
    }
  }, [conversationId])

  useEffect(() => {
    loadConversation()
  }, [loadConversation])

  const saveConversation = useCallback(
    async (updatedConversation: Conversation) => {
      try {
        updatedConversation.updatedAt = new Date().toISOString()
        await window.electronAPI.saveConversation(updatedConversation)
        setConversation(updatedConversation)
        return true
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to save conversation'
        )
        return false
      }
    },
    []
  )

  const addMessage = useCallback(
    async (content: string, role: 'user' | 'assistant' = 'user') => {
      if (!conversation) return

      const newMessage: Message = {
        id: crypto.randomUUID(),
        role,
        content,
        createdAt: new Date().toISOString()
      }

      const updatedConversation: Conversation = {
        ...conversation,
        messages: [...conversation.messages, newMessage],
        title:
          conversation.messages.length === 0 && role === 'user'
            ? content.slice(0, 50) || 'New Conversation'
            : conversation.title
      }

      await saveConversation(updatedConversation)
      return newMessage
    },
    [conversation, saveConversation]
  )

  const updateMessage = useCallback(
    async (messageId: string, content: string) => {
      if (!conversation) return

      const updatedMessages = conversation.messages.map(msg =>
        msg.id === messageId
          ? { ...msg, content, editedAt: new Date().toISOString() }
          : msg
      )

      const updatedConversation: Conversation = {
        ...conversation,
        messages: updatedMessages
      }

      await saveConversation(updatedConversation)
    },
    [conversation, saveConversation]
  )

  const deleteMessage = useCallback(
    async (messageId: string) => {
      if (!conversation) return

      const updatedMessages = conversation.messages.filter(
        msg => msg.id !== messageId
      )
      const updatedConversation: Conversation = {
        ...conversation,
        messages: updatedMessages
      }

      await saveConversation(updatedConversation)
    },
    [conversation, saveConversation]
  )

  const regenerateResponse = useCallback(
    async (messageId: string) => {
      if (!conversation) return

      // Find the user message that this assistant message responds to
      const assistantMessageIndex = conversation.messages.findIndex(
        msg => msg.id === messageId
      )
      if (
        assistantMessageIndex === -1 ||
        conversation.messages[assistantMessageIndex].role !== 'assistant'
      ) {
        return
      }

      // Remove the assistant message and any messages after it
      const updatedMessages = conversation.messages.slice(
        0,
        assistantMessageIndex
      )

      const updatedConversation: Conversation = {
        ...conversation,
        messages: updatedMessages
      }

      await saveConversation(updatedConversation)

      // Trigger regeneration by getting the last user message
      const lastUserMessage = updatedMessages
        .slice()
        .reverse()
        .find(msg => msg.role === 'user')

      if (lastUserMessage) {
        // This will be handled by the component to generate a new response
        return lastUserMessage
      }
    },
    [conversation, saveConversation]
  )

  return {
    conversation,
    loading,
    error,
    addMessage,
    updateMessage,
    deleteMessage,
    regenerateResponse,
    saveConversation,
    refreshConversation: loadConversation
  }
}
