import { useState, useEffect } from 'react'
import { Sidebar } from './components/Sidebar'
import { ChatArea } from './components/ChatArea'
import { ModelSelector } from './components/ModelSelector'
import { useConversations } from './hooks/useConversations'
import { useConversation } from './hooks/useConversation'
import { useLocalStorageState } from './hooks/useLocalStorageState'
import { generateAIResponseStream } from './services/aiService'
import type { Conversation, Message } from './types'
import './index.css'

function App() {
  const [currentConversationId, setCurrentConversationId] = useState<
    string | null
  >(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [selectedModel, setSelectedModel] = useLocalStorageState<string | null>(
    'openchatbot:selectedModel',
    null
  )
  const [customInstructions] = useLocalStorageState<string>(
    'openchatbot:customInstructions',
    ''
  )

  const {
    conversations,
    loading: conversationsLoading,
    createConversation,
    deleteConversation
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
    if (conversation && conversation.model) setSelectedModel(conversation.model)
  }, [conversation])

  const handleNewConversation = async () => {
    const newId = await createConversation()
    setCurrentConversationId(newId)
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
      const newId = await createConversation()
      currentConvId = newId
      setCurrentConversationId(newId)

      // Wait a bit for the database to persist
      await new Promise(resolve => setTimeout(resolve, 100))

      // Try to load the conversation multiple times with retries
      let retries = 3
      while (!currentConv && retries > 0) {
        currentConv = await window.electronAPI.getConversation(newId)
        if (currentConv) {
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
      currentConv = await window.electronAPI.getConversation(currentConvId)
      if (currentConv) {
        await refreshConversation()
      }
    }

    if (!currentConv) {
      alert('Failed to load conversation. Please try again.')
      return
    }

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

    // Use the hook's saveConversation to update state immediately
    await saveConversationHook(updatedConv)

    // Generate AI response with full conversation history using streaming
    setIsGenerating(true)
    setIsStreaming(true)

    try {
      // Get conversation history up to (but not including) the user message we just added
      const conversationHistory = updatedConv.messages.slice(0, -1) // Exclude the last (user) message

      // Create a placeholder assistant message for streaming
      const assistantMessageId = crypto.randomUUID()
      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString()
      }

      // Add empty assistant message to conversation for streaming
      const streamingConv: Conversation = {
        ...updatedConv,
        messages: [...updatedConv.messages, assistantMessage]
      }
      await saveConversationHook(streamingConv)

      // Stream the response
      let fullResponse = ''
      await generateAIResponseStream(
        content,
        conversationHistory,
        selectedModel,
        (chunk: string) => {
          fullResponse += chunk
          // Update the message in real-time (only update React state, not DB)
          // We'll save to DB once at the end
          const latestMessages = [...streamingConv.messages]
          const messageIndex = latestMessages.findIndex(
            msg => msg.id === assistantMessageId
          )
          if (messageIndex !== -1) {
            latestMessages[messageIndex] = {
              ...latestMessages[messageIndex],
              content: fullResponse
            }
            // Update local state only (not persisted to DB yet)
            streamingConv.messages = latestMessages
            // Trigger a re-render by updating conversation state
            // This is async but we don't await to avoid blocking streaming
            saveConversationHook({
              ...streamingConv,
              messages: latestMessages
            })
          }
        },
        customInstructions || undefined
      )

      // Get the latest conversation state and save final response
      const latestConv = await window.electronAPI.getConversation(
        currentConvId!
      )
      if (!latestConv) {
        throw new Error('Failed to load conversation after generating response')
      }

      const finalConv: Conversation = {
        ...latestConv,
        messages: latestConv.messages.map((msg: Message) =>
          msg.id === assistantMessageId
            ? { ...msg, content: fullResponse }
            : msg
        )
      }

      // Save final conversation with complete response
      await saveConversationHook(finalConv)
    } catch (error) {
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
    if (!selectedModel) {
      alert('Please select a model first')
      return
    }

    if (!conversation) return

    // Find the index of the message being edited
    const messageIndex = conversation.messages.findIndex(
      m => m.id === messageId
    )

    if (messageIndex === -1) return

    const message = conversation.messages[messageIndex]

    // Only handle editing user messages
    if (message.role !== 'user') return

    // Update the message content
    const updatedMessage = {
      ...message,
      content: newContent
    }

    // Remove all messages after the edited message (including the assistant response)
    const messagesUpToEdit = conversation.messages.slice(0, messageIndex)
    const updatedMessages = [...messagesUpToEdit, updatedMessage]

    // Save the conversation with the edited message and removed subsequent messages
    const updatedConv: Conversation = {
      ...conversation,
      messages: updatedMessages
    }

    await saveConversationHook(updatedConv)

    // Generate a new assistant response based on the edited message
    setIsGenerating(true)
    setIsStreaming(true)

    try {
      // Get conversation history up to (but not including) the edited user message
      const conversationHistory = messagesUpToEdit

      // Create a placeholder assistant message for streaming
      const assistantMessageId = crypto.randomUUID()
      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString()
      }

      // Add empty assistant message for streaming
      const streamingConv: Conversation = {
        ...updatedConv,
        messages: [...updatedMessages, assistantMessage]
      }
      await saveConversationHook(streamingConv)

      // Stream the response
      let fullResponse = ''
      await generateAIResponseStream(
        newContent,
        conversationHistory,
        selectedModel,
        (chunk: string) => {
          fullResponse += chunk
          // Update the message in real-time
          const updatedMessages = streamingConv.messages.map(msg =>
            msg.id === assistantMessageId
              ? { ...msg, content: fullResponse }
              : msg
          )
          const updatedConv: Conversation = {
            ...streamingConv,
            messages: updatedMessages
          }
          saveConversationHook(updatedConv)
        },
        customInstructions || undefined
      )

      const finalConv: Conversation = {
        ...streamingConv,
        messages: streamingConv.messages.map(msg =>
          msg.id === assistantMessageId
            ? { ...msg, content: fullResponse }
            : msg
        )
      }

      await saveConversationHook(finalConv)
    } catch (error) {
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
        // Create a placeholder assistant message for streaming
        const assistantMessageId = crypto.randomUUID()
        const assistantMessage: Message = {
          id: assistantMessageId,
          role: 'assistant',
          content: '',
          createdAt: new Date().toISOString()
        }

        // Add empty assistant message for streaming
        const streamingConv: Conversation = {
          ...updatedConv,
          messages: [...updatedConv.messages, assistantMessage]
        }
        await saveConversationHook(streamingConv)

        // Stream the response
        let fullResponse = ''
        await generateAIResponseStream(
          lastUserMessage.content,
          updatedMessages,
          selectedModel,
          (chunk: string) => {
            fullResponse += chunk
            // Update the message in real-time
            const updatedMessages = streamingConv.messages.map(msg =>
              msg.id === assistantMessageId
                ? { ...msg, content: fullResponse }
                : msg
            )
            const updatedConv: Conversation = {
              ...streamingConv,
              messages: updatedMessages
            }
            saveConversationHook(updatedConv)
          },
          customInstructions || undefined
        )

        const finalConv: Conversation = {
          ...streamingConv,
          messages: streamingConv.messages.map(msg =>
            msg.id === assistantMessageId
              ? { ...msg, content: fullResponse }
              : msg
          )
        }

        await saveConversationHook(finalConv)
      } catch (error) {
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
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar
        conversations={conversations}
        currentConversationId={currentConversationId}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        loading={conversationsLoading}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="px-6 py-3 border-b border-border bg-bg flex items-center justify-start">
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
