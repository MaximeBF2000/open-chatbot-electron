import React, { useState, useEffect } from 'react'
import { Sidebar } from './components/Sidebar'
import { ChatArea } from './components/ChatArea'
import { ModelSelector } from './components/ModelSelector'
import { useConversations } from './hooks/useConversations'
import { useConversation } from './hooks/useConversation'
import { generateAIResponse } from './services/aiService'
import type { Conversation, Message } from './types'
import './App.css'

function App() {
  const [currentConversationId, setCurrentConversationId] = useState<
    string | null
  >(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [selectedModel, setSelectedModel] = useState<string | null>(null)

  const {
    conversations,
    loading: conversationsLoading,
    createConversation,
    deleteConversation
  } = useConversations()

  const {
    conversation,
    loading: conversationLoading,
    addMessage,
    updateMessage,
    regenerateResponse,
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
    if (conversation) {
      setSelectedModel(conversation.model)
    } else {
      setSelectedModel(null)
    }
  }, [conversation])

  const handleNewConversation = async () => {
    const newId = await createConversation()
    setCurrentConversationId(newId)
    setSelectedModel(null)
  }

  const handleSelectModel = async (model: string) => {
    setSelectedModel(model)
    if (conversation) {
      // Update conversation with new model
      const updatedConversation = {
        ...conversation,
        model: model
      }
      await saveConversationHook(updatedConversation)
    }
  }

  const handleSelectConversation = (id: string) => {
    setCurrentConversationId(id)
  }

  const handleDeleteConversation = async (id: string) => {
    await deleteConversation(id)
    if (currentConversationId === id) {
      setCurrentConversationId(null)
      if (conversations.length > 1) {
        const remaining = conversations.find(c => c.id !== id)
        if (remaining) {
          setCurrentConversationId(remaining.id)
        }
      }
    }
  }

  const handleSendMessage = async (content: string) => {
    if (!selectedModel) {
      alert('Please select a model first')
      return
    }

    let currentConvId = currentConversationId
    let currentConv = conversation

    // Create a new conversation if none exists
    if (!currentConv) {
      console.log('No conversation exists, creating new one...')
      const newId = await createConversation()
      console.log('Created conversation with ID:', newId)
      currentConvId = newId
      setCurrentConversationId(newId)

      // Wait a bit for the database to persist
      await new Promise(resolve => setTimeout(resolve, 100))

      // Try to load the conversation multiple times with retries
      let retries = 3
      while (!currentConv && retries > 0) {
        console.log(
          `Attempting to load conversation ${newId}, retries left: ${retries}`
        )
        currentConv = await window.electronAPI.getConversation(newId)
        if (currentConv) {
          console.log('Successfully loaded conversation:', currentConv.id)
          break
        }
        await new Promise(resolve => setTimeout(resolve, 100))
        retries--
      }

      if (currentConv) {
        // Set model on new conversation
        currentConv.model = selectedModel
        await saveConversationHook(currentConv)
        // Update local reference
        currentConv = { ...currentConv, model: selectedModel }
      }
    }

    // Ensure we have a conversation before proceeding
    if (!currentConv && currentConvId) {
      console.log('Attempting to load conversation:', currentConvId)
      currentConv = await window.electronAPI.getConversation(currentConvId)
      if (currentConv) {
        console.log('Loaded conversation:', currentConv.id)
        await refreshConversation()
      } else {
        console.error('Failed to load conversation with ID:', currentConvId)
      }
    }

    if (!currentConv) {
      console.error(
        'Failed to load conversation after all attempts. ID:',
        currentConvId
      )
      alert('Failed to load conversation. Please try again.')
      return
    }

    console.log(
      'Using conversation:',
      currentConv.id,
      'with',
      currentConv.messages.length,
      'messages'
    )

    // Add user message directly to database and refresh
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      createdAt: new Date().toISOString()
    }

    const updatedConv: Conversation = {
      ...currentConv,
      messages: [...currentConv.messages, userMessage],
      title:
        currentConv.messages.length === 0
          ? content.slice(0, 50) || 'New Conversation'
          : currentConv.title
    }

    console.log('Saving user message to conversation:', updatedConv.id)
    // Use the hook's saveConversation to update state immediately
    await saveConversationHook(updatedConv)
    console.log('User message saved, state updated')

    // Generate AI response with full conversation history
    setIsGenerating(true)
    setIsStreaming(true)

    try {
      // Get conversation history up to (but not including) the user message we just added
      // The user message is already in updatedConv.messages, so we pass all messages
      // and generateAIResponse will handle it correctly
      const conversationHistory = updatedConv.messages.slice(0, -1) // Exclude the last (user) message
      const response = await generateAIResponse(
        content,
        conversationHistory,
        selectedModel
      )

      // Add assistant message
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: response,
        createdAt: new Date().toISOString()
      }

      // Get the latest conversation state
      const latestConv = await window.electronAPI.getConversation(
        currentConvId!
      )
      if (!latestConv) {
        throw new Error('Failed to load conversation after generating response')
      }

      const finalConv: Conversation = {
        ...latestConv,
        messages: [...latestConv.messages, assistantMessage]
      }

      // Use hook's saveConversation to update state immediately
      await saveConversationHook(finalConv)
    } catch (error) {
      console.error('Error generating response:', error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Sorry, I encountered an error while generating a response. Please check your AI service configuration.'

      const errorMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: errorMessage,
        createdAt: new Date().toISOString()
      }

      // Get the latest conversation state
      const latestConv = await window.electronAPI.getConversation(
        currentConvId!
      )
      if (!latestConv) {
        console.error('Failed to load conversation for error message')
        return
      }

      const errorConv: Conversation = {
        ...latestConv,
        messages: [...latestConv.messages, errorMsg]
      }

      // Use hook's saveConversation to update state immediately
      await saveConversationHook(errorConv)
    } finally {
      setIsGenerating(false)
      setIsStreaming(false)
    }
  }

  const handleEditMessage = async (messageId: string, newContent: string) => {
    console.log('handleEditMessage called:', { messageId, newContent })

    if (!selectedModel) {
      alert('Please select a model first')
      return
    }

    if (!conversation) {
      console.error('No conversation available')
      return
    }

    console.log('Current conversation messages:', conversation.messages.length)

    // Find the index of the message being edited
    const messageIndex = conversation.messages.findIndex(
      m => m.id === messageId
    )

    console.log('Message index:', messageIndex)

    if (messageIndex === -1) {
      console.error('Message not found:', messageId)
      return
    }

    const message = conversation.messages[messageIndex]
    console.log('Message to edit:', {
      id: message.id,
      role: message.role,
      content: message.content
    })

    // Only handle editing user messages
    if (message.role !== 'user') {
      console.log('Not a user message, skipping')
      return
    }

    // Update the message content
    const updatedMessage = {
      ...message,
      content: newContent
    }

    // Remove all messages after the edited message (including the assistant response)
    const messagesUpToEdit = conversation.messages.slice(0, messageIndex)
    const updatedMessages = [...messagesUpToEdit, updatedMessage]

    console.log('Messages after edit:', {
      before: messagesUpToEdit.length,
      after: updatedMessages.length,
      removed: conversation.messages.length - updatedMessages.length
    })

    // Save the conversation with the edited message and removed subsequent messages
    const updatedConv: Conversation = {
      ...conversation,
      messages: updatedMessages
    }

    console.log('Saving conversation with edited message...')
    await saveConversationHook(updatedConv)
    console.log('Conversation saved, generating new response...')

    // Generate a new assistant response based on the edited message
    setIsGenerating(true)
    setIsStreaming(true)

    try {
      // Get conversation history up to (but not including) the edited user message
      const conversationHistory = messagesUpToEdit
      console.log(
        'Generating response with history:',
        conversationHistory.length,
        'messages'
      )

      const response = await generateAIResponse(
        newContent,
        conversationHistory,
        selectedModel
      )

      console.log('Response generated:', response.substring(0, 50) + '...')

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: response,
        createdAt: new Date().toISOString()
      }

      const finalConv: Conversation = {
        ...updatedConv,
        messages: [...updatedMessages, assistantMessage]
      }

      console.log(
        'Saving final conversation with',
        finalConv.messages.length,
        'messages'
      )
      await saveConversationHook(finalConv)
      console.log('Edit complete!')
    } catch (error) {
      console.error('Error generating response:', error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Sorry, I encountered an error while generating a response.'

      const errorMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: errorMessage,
        createdAt: new Date().toISOString()
      }

      const errorConv: Conversation = {
        ...updatedConv,
        messages: [...updatedMessages, errorMsg]
      }

      await saveConversationHook(errorConv)
    } finally {
      setIsGenerating(false)
      setIsStreaming(false)
    }
  }

  const handleRegenerateResponse = async (messageId: string) => {
    if (!selectedModel) {
      alert('Please select a model first')
      return
    }

    if (!conversation) return

    // Find the assistant message and remove it
    const assistantMessageIndex = conversation.messages.findIndex(
      m => m.id === messageId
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

    const updatedConv: Conversation = {
      ...conversation,
      messages: updatedMessages
    }

    // Use hook's saveConversation to update state immediately
    await saveConversationHook(updatedConv)

    // Get the last user message
    const lastUserMessage = updatedMessages
      .slice()
      .reverse()
      .find(msg => msg.role === 'user')

    if (lastUserMessage) {
      setIsGenerating(true)
      setIsStreaming(true)

      try {
        const response = await generateAIResponse(
          lastUserMessage.content,
          updatedMessages,
          selectedModel
        )

        const assistantMessage: Message = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: response,
          createdAt: new Date().toISOString()
        }

        const finalConv: Conversation = {
          ...updatedConv,
          messages: [...updatedConv.messages, assistantMessage]
        }

        await saveConversationHook(finalConv)
      } catch (error) {
        console.error('Error generating response:', error)
        const errorMessage =
          error instanceof Error
            ? error.message
            : 'Sorry, I encountered an error while generating a response.'

        const errorMsg: Message = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: errorMessage,
          createdAt: new Date().toISOString()
        }

        const errorConv: Conversation = {
          ...updatedConv,
          messages: [...updatedConv.messages, errorMsg]
        }

        await saveConversationHook(errorConv)
      } finally {
        setIsGenerating(false)
        setIsStreaming(false)
      }
    }
  }

  return (
    <div className="app">
      <Sidebar
        conversations={conversations}
        currentConversationId={currentConversationId}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        loading={conversationsLoading}
      />
      <div className="chat-container">
        <div className="chat-header">
          <ModelSelector
            selectedModel={selectedModel}
            onSelectModel={handleSelectModel}
            disabled={isGenerating || isStreaming}
          />
        </div>
        <ChatArea
          messages={conversation?.messages || []}
          onSendMessage={handleSendMessage}
          onEditMessage={handleEditMessage}
          onRegenerateResponse={handleRegenerateResponse}
          isLoading={isGenerating || conversationLoading}
          isStreaming={isStreaming}
        />
      </div>
    </div>
  )
}

export default App
