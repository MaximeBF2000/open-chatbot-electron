import { useState, useCallback, useRef } from 'react'
import { generateAIResponseStream } from '../services/aiService'
import {
  createAssistantMessage,
  createErrorMessage
} from '../services/messageService'
import type { Conversation, Message, ToolCall } from '../types'

interface UseAIStreamingOptions {
  onStreamStart?: () => void
  onStreamEnd?: () => void
  onError?: (error: Error) => void
}

interface StreamResponseParams {
  userMessage: string
  conversationHistory: Message[]
  model: string
  conversation: Conversation
  saveConversation: (conv: Conversation) => Promise<boolean | void>
  customInstructions?: string
  webToolsEnabled?: boolean
  mcpConfig?: any
}

/**
 * Hook for handling AI response streaming
 *
 * Manages the streaming state and handles the streaming logic
 * for sending messages, editing messages, and regenerating responses
 */
export function useAIStreaming(options: UseAIStreamingOptions = {}) {
  const [isGenerating, setIsGenerating] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const stopFunctionRef = useRef<(() => void) | null>(null)

  const streamResponse = useCallback(
    async ({
      userMessage,
      conversationHistory,
      model,
      conversation,
      saveConversation,
      customInstructions,
      webToolsEnabled = true,
      mcpConfig = null
    }: StreamResponseParams): Promise<void> => {
      setIsGenerating(true)
      setIsStreaming(true)
      options.onStreamStart?.()

      try {
        // Create a placeholder assistant message for streaming
        const assistantMessageId = crypto.randomUUID()
        const assistantMessage = createAssistantMessage()
        assistantMessage.id = assistantMessageId
        assistantMessage.toolCalls = []

        // Track tool calls by their ID
        const toolCallsMap = new Map<string, ToolCall>()

        // Add empty assistant message to conversation for streaming
        const streamingConv: Conversation = {
          ...conversation,
          messages: [...conversation.messages, assistantMessage]
        }
        await saveConversation(streamingConv)

        // Stream the response
        let fullResponse = ''
        const { promise, stop } = generateAIResponseStream(
          userMessage,
          conversationHistory,
          model,
          (chunk: string) => {
            fullResponse += chunk
            // Update the message in real-time
            const updatedMessages = streamingConv.messages.map(msg =>
              msg.id === assistantMessageId
                ? { ...msg, content: fullResponse, toolCalls: Array.from(toolCallsMap.values()) }
                : msg
            )
            streamingConv.messages = updatedMessages
            // Trigger a re-render by updating conversation state
            // This is async but we don't await to avoid blocking streaming
            saveConversation({
              ...streamingConv,
              messages: updatedMessages
            })
          },
          customInstructions || undefined,
          webToolsEnabled,
          mcpConfig,
          (toolCallEvent) => {
            // Handle tool call events
            if (toolCallEvent.type === 'tool_call_start') {
              // Create or update tool call
              const toolCall: ToolCall = {
                id: toolCallEvent.toolCallId,
                toolName: toolCallEvent.toolName,
                args: toolCallEvent.args,
                status: 'calling'
              }
              toolCallsMap.set(toolCallEvent.toolCallId, toolCall)
            } else if (toolCallEvent.type === 'tool_call_end') {
              // Update tool call with result
              const existing = toolCallsMap.get(toolCallEvent.toolCallId)
              if (existing) {
                existing.status = 'completed'
                existing.result = toolCallEvent.result
                toolCallsMap.set(toolCallEvent.toolCallId, existing)
              }
            } else if (toolCallEvent.type === 'tool_call_error') {
              // Update tool call with error
              const existing = toolCallsMap.get(toolCallEvent.toolCallId)
              if (existing) {
                existing.status = 'error'
                existing.error = toolCallEvent.error
                toolCallsMap.set(toolCallEvent.toolCallId, existing)
              }
            }

            // Update the message with current tool calls
            const updatedMessages = streamingConv.messages.map(msg =>
              msg.id === assistantMessageId
                ? { ...msg, toolCalls: Array.from(toolCallsMap.values()) }
                : msg
            )
            streamingConv.messages = updatedMessages
            // Trigger a re-render by updating conversation state
            saveConversation({
              ...streamingConv,
              messages: updatedMessages
            })
          }
        )

        // Store stop function so it can be called
        stopFunctionRef.current = stop

        const finalResponse = await promise

        // Get the latest conversation state and save final response
        // (finalResponse may be partial if stream was stopped)
        const latestConv = await window.electronAPI.getConversation(
          conversation.id
        )
        if (!latestConv) {
          throw new Error(
            'Failed to load conversation after generating response'
          )
        }

        const finalConv: Conversation = {
          ...latestConv,
          messages: latestConv.messages.map((msg: Message) =>
            msg.id === assistantMessageId
              ? { ...msg, content: finalResponse, toolCalls: Array.from(toolCallsMap.values()) }
              : msg
          )
        }

        // Save final conversation with complete or partial response
        await saveConversation(finalConv)
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : 'Sorry, I encountered an error while generating a response. Please check your AI service configuration.'

        const errorMsg = createErrorMessage(errorMessage)

        // Get the latest conversation state
        const latestConv = await window.electronAPI.getConversation(
          conversation.id
        )
        if (!latestConv) {
          options.onError?.(
            error instanceof Error ? error : new Error(errorMessage)
          )
          return
        }

        const errorConv: Conversation = {
          ...latestConv,
          messages: [...latestConv.messages, errorMsg]
        }

        await saveConversation(errorConv)
        options.onError?.(
          error instanceof Error ? error : new Error(errorMessage)
        )
      } finally {
        setIsGenerating(false)
        setIsStreaming(false)
        stopFunctionRef.current = null
        options.onStreamEnd?.()
      }
    },
    [options]
  )

  const stopStream = useCallback(() => {
    if (stopFunctionRef.current) {
      stopFunctionRef.current()
      stopFunctionRef.current = null
      setIsGenerating(false)
      setIsStreaming(false)
      options.onStreamEnd?.()
    }
  }, [options])

  return {
    isGenerating,
    isStreaming,
    streamResponse,
    stopStream
  }
}
