import { useState, useEffect, useCallback } from 'react'
import { useConversations } from './useConversations'
import { useConversation } from './useConversation'
import { useLocalStorageState } from './useLocalStorageState'
import type { Conversation } from '../types'

/**
 * Hook for managing conversation state and operations
 *
 * Consolidates conversation selection, creation, deletion, and model management
 */
export function useConversationManager() {
  const [currentConversationId, setCurrentConversationId] = useState<
    string | null
  >(null)
  const [selectedModel, setSelectedModel] = useLocalStorageState<string | null>(
    'openchatbot:selectedModel',
    null
  )

  const {
    conversations,
    loading: conversationsLoading,
    createConversation: createConversationHook,
    deleteConversation: deleteConversationHook,
    renameConversation: renameConversationHook
  } = useConversations()

  const {
    conversation,
    loading: conversationLoading,
    saveConversation: saveConversationHook,
    refreshConversation
  } = useConversation(currentConversationId)

  // Auto-select first conversation if available
  useEffect(() => {
    if (currentConversationId === null && conversations.length > 0) {
      setCurrentConversationId(conversations[0].id)
    }
  }, [conversations, currentConversationId])

  // Update selected model when conversation changes
  useEffect(() => {
    if (conversation && conversation.model) {
      setSelectedModel(conversation.model)
    }
  }, [conversation, setSelectedModel])

  /**
   * Create a new conversation and ensure it's loaded
   */
  const createConversation = useCallback(async (): Promise<Conversation> => {
    const newId = await createConversationHook()
    setCurrentConversationId(newId)

    // Wait a bit for the database to persist
    await new Promise(resolve => setTimeout(resolve, 100))

    // Try to load the conversation multiple times with retries
    let retries = 3
    let newConversation: Conversation | null = null
    while (!newConversation && retries > 0) {
      newConversation = await window.electronAPI.getConversation(newId)
      if (newConversation) {
        break
      }
      await new Promise(resolve => setTimeout(resolve, 100))
      retries--
    }

    if (!newConversation) {
      throw new Error('Failed to create conversation')
    }

    return newConversation
  }, [createConversationHook])

  /**
   * Select a conversation by ID
   */
  const selectConversation = useCallback((id: string) => {
    setCurrentConversationId(id)
  }, [])

  /**
   * Delete a conversation
   */
  const deleteConversation = useCallback(
    async (id: string) => {
      await deleteConversationHook(id)
      if (currentConversationId === id) {
        setCurrentConversationId(null)
        if (conversations.length > 1) {
          const remaining = conversations.find(c => c.id !== id)
          if (remaining) {
            setCurrentConversationId(remaining.id)
          }
        }
      }
    },
    [currentConversationId, conversations, deleteConversationHook]
  )

  /**
   * Rename a conversation
   */
  const renameConversation = useCallback(
    async (id: string, newTitle: string) => {
      await renameConversationHook(id, newTitle)
      // If this is the current conversation, refresh it to get updated title
      if (currentConversationId === id) {
        await refreshConversation()
      }
    },
    [currentConversationId, renameConversationHook, refreshConversation]
  )

  /**
   * Select a model and update the current conversation if it exists
   */
  const selectModel = useCallback(
    async (model: string) => {
      setSelectedModel(model)
      if (conversation) {
        const updatedConversation = {
          ...conversation,
          model: model
        }
        await saveConversationHook(updatedConversation)
      }
    },
    [conversation, saveConversationHook, setSelectedModel]
  )

  /**
   * Ensure we have a conversation, creating one if needed
   */
  const ensureConversation = useCallback(async (): Promise<Conversation> => {
    if (conversation) {
      return conversation
    }

    // Create a new conversation if none exists
    const newConversation = await createConversation()

    // Set model on new conversation if one is selected
    if (selectedModel) {
      newConversation.model = selectedModel
      await saveConversationHook(newConversation)
      return { ...newConversation, model: selectedModel }
    }

    return newConversation
  }, [conversation, createConversation, selectedModel, saveConversationHook])

  return {
    // State
    currentConversationId,
    conversation,
    conversations,
    selectedModel,
    conversationsLoading,
    conversationLoading,

    // Actions
    createConversation,
    selectConversation,
    deleteConversation,
    renameConversation,
    selectModel,
    ensureConversation,
    saveConversation: saveConversationHook,
    refreshConversation
  }
}
