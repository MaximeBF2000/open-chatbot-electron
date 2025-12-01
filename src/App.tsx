import { useLocalStorageState } from './hooks/useLocalStorageState'
import { useConversationManager } from './hooks/useConversationManager'
import { useAIStreaming } from './hooks/useAIStreaming'
import { useToast } from './contexts/ToastContext'
import {
  createUserMessage,
  createAssistantMessage,
  getLastUserMessage,
  updateMessageContent
} from './services/messageService'
import type { FileAttachment } from './types'
import { Sidebar } from './components/Sidebar'
import { ChatArea } from './components/ChatArea'
import { ModelSelector } from './components/ModelSelector'
import type { Conversation, Message } from './types'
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

  const handleSendMessage = async (
    content: string,
    files?: FileAttachment[]
  ) => {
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

    // Build file context if files are provided
    let fileContextMessage: Message | null = null
    if (files && files.length > 0) {
      // Combine all file contents
      const fileContexts = files
        .map(file => {
          if (file.processedContent) {
            return file.processedContent
          }
          return `[File: ${file.name}]\n\n(File content not processed)`
        })
        .join('\n\n---\n\n')

      const fileContextContent = `The user has uploaded ${files.length} file(s). Here is the content:\n\n${fileContexts}`

      // Create assistant message with file context
      fileContextMessage = createAssistantMessage()
      fileContextMessage.content = fileContextContent
    }

    // Add user message to conversation (with attachments if any)
    const userMessage = createUserMessage(content)
    if (files && files.length > 0) {
      userMessage.attachments = files
    }

    // Build messages array: existing messages + file context (if any) + user message
    const messagesToAdd: Message[] = []
    if (fileContextMessage) {
      messagesToAdd.push(fileContextMessage)
    }
    messagesToAdd.push(userMessage)

    const updatedConv: Conversation = {
      ...currentConv,
      messages: [...currentConv.messages, ...messagesToAdd],
      title:
        currentConv.messages.length === 0
          ? content.slice(0, 50) || 'New Conversation'
          : currentConv.title
    }

    // Save conversation with user message and file context
    await saveConversation(updatedConv)

    // Get conversation history up to (but not including) the user message we just added
    // This includes the file context message if it exists
    const conversationHistory = updatedConv.messages.slice(0, -1)

    // Build user message with file context for the AI
    let userMessageForAI = content
    if (files && files.length > 0) {
      const fileSummary = files.map(f => `- ${f.name} (${f.type})`).join('\n')
      userMessageForAI = `${content}\n\n[Attached files: ${files.length}]\n${fileSummary}`
    }

    // Stream AI response
    await streamResponse({
      userMessage: userMessageForAI,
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
