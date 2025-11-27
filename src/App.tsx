import { useLocalStorageState } from './hooks/useLocalStorageState'
import { useConversationManager } from './hooks/useConversationManager'
import { useAIStreaming } from './hooks/useAIStreaming'
import { useToast } from './contexts/ToastContext'
import {
  createUserMessage,
  getLastUserMessage,
  updateMessageContent
} from './services/messageService'
import { Sidebar } from './components/Sidebar'
import { ChatArea } from './components/ChatArea'
import { ModelSelector } from './components/ModelSelector'
import type { Conversation } from './types'
import './index.css'

function App() {
  const [customInstructions] = useLocalStorageState<string>(
    'openchatbot:customInstructions',
    ''
  )
  const [webToolsEnabled] = useLocalStorageState<boolean>(
    'openchatbot:webToolsEnabled',
    true
  )
  const [mcpEnabled] = useLocalStorageState<boolean>(
    'openchatbot:mcpEnabled',
    false
  )
  const [mcpConfigJson] = useLocalStorageState<string>(
    'openchatbot:mcpConfigJson',
    '{}'
  )

  const {
    currentConversationId,
    conversation,
    conversations,
    selectedModel,
    conversationsLoading,
    conversationLoading,
    createConversation,
    selectConversation,
    deleteConversation,
    renameConversation,
    selectModel,
    ensureConversation,
    saveConversation
  } = useConversationManager()

  const { isGenerating, isStreaming, streamResponse, stopStream } =
    useAIStreaming()
  const { toast } = useToast()

  const handleSendMessage = async (content: string) => {
    if (!selectedModel) {
      toast.error('Please select a model first')
      return
    }

    // Ensure we have a conversation
    let currentConv: Conversation
    try {
      currentConv = await ensureConversation()
    } catch (error) {
      toast.error('Failed to load conversation. Please try again.')
      return
    }

    // Add user message to conversation
    const userMessage = createUserMessage(content)

    const updatedConv: Conversation = {
      ...currentConv,
      messages: [...currentConv.messages, userMessage],
      title:
        currentConv.messages.length === 0
          ? content.slice(0, 50) || 'New Conversation'
          : currentConv.title
    }

    // Save conversation with user message
    await saveConversation(updatedConv)

    // Get conversation history up to (but not including) the user message we just added
    const conversationHistory = updatedConv.messages.slice(0, -1)

    // Stream AI response
    await streamResponse({
      userMessage: content,
      conversationHistory,
      model: selectedModel,
      conversation: updatedConv,
      saveConversation,
      customInstructions: customInstructions || undefined,
      webToolsEnabled,
      mcpConfig: mcpEnabled
        ? (() => {
            try {
              const parsed = JSON.parse(mcpConfigJson || '{}')
              // Only return if it's a non-empty object
              if (
                typeof parsed === 'object' &&
                parsed !== null &&
                !Array.isArray(parsed) &&
                Object.keys(parsed).length > 0
              ) {
                return parsed
              }
              return null
            } catch (error) {
              console.error('[App] Error parsing MCP config:', error)
              return null
            }
          })()
        : null
    })
  }

  const handleEditMessage = async (messageId: string, newContent: string) => {
    if (!selectedModel) {
      toast.error('Please select a model first')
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
    const updatedMessage = updateMessageContent(message, newContent)

    // Remove all messages after the edited message (including the assistant response)
    const messagesUpToEdit = conversation.messages.slice(0, messageIndex)
    const updatedMessages = [...messagesUpToEdit, updatedMessage]

    // Save the conversation with the edited message and removed subsequent messages
    const updatedConv: Conversation = {
      ...conversation,
      messages: updatedMessages
    }

    await saveConversation(updatedConv)

    // Get conversation history up to (but not including) the edited user message
    const conversationHistory = messagesUpToEdit

    // Stream AI response
    await streamResponse({
      userMessage: newContent,
      conversationHistory,
      model: selectedModel,
      conversation: updatedConv,
      saveConversation,
      customInstructions: customInstructions || undefined,
      webToolsEnabled,
      mcpConfig: mcpEnabled
        ? (() => {
            try {
              const parsed = JSON.parse(mcpConfigJson || '{}')
              // Only return if it's a non-empty object
              if (
                typeof parsed === 'object' &&
                parsed !== null &&
                !Array.isArray(parsed) &&
                Object.keys(parsed).length > 0
              ) {
                return parsed
              }
              return null
            } catch (error) {
              console.error('[App] Error parsing MCP config:', error)
              return null
            }
          })()
        : null
    })
  }

  const handleRegenerateResponse = async (messageId: string) => {
    if (!selectedModel) {
      toast.error('Please select a model first')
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

    // Save conversation with removed messages
    await saveConversation(updatedConv)

    // Get the last user message
    const lastUserMessage = getLastUserMessage(updatedMessages)

    if (lastUserMessage) {
      // Stream AI response
      await streamResponse({
        userMessage: lastUserMessage.content,
        conversationHistory: updatedMessages,
        model: selectedModel,
        conversation: updatedConv,
        saveConversation,
        customInstructions: customInstructions || undefined,
        webToolsEnabled,
        mcpConfig: mcpEnabled
          ? (() => {
              try {
                const parsed = JSON.parse(mcpConfigJson || '{}')
                // Only return if it's a non-empty object
                if (
                  typeof parsed === 'object' &&
                  parsed !== null &&
                  !Array.isArray(parsed) &&
                  Object.keys(parsed).length > 0
                ) {
                  return parsed
                }
                return null
              } catch (error) {
                console.error('[App] Error parsing MCP config:', error)
                return null
              }
            })()
          : null
      })
    }
  }

  const handleNewConversation = async () => {
    await createConversation()
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar
        conversations={conversations}
        currentConversationId={currentConversationId}
        onSelectConversation={selectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={deleteConversation}
        onRenameConversation={renameConversation}
        loading={conversationsLoading}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="px-6 py-3 border-b border-border bg-bg flex items-center justify-start">
          <ModelSelector
            selectedModel={selectedModel}
            onSelectModel={selectModel}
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
          onStopStream={stopStream}
        />
      </div>
    </div>
  )
}

export default App
