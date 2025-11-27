import { ipcMain } from 'electron'
import {
  generateAIResponse,
  generateAIResponseStream,
  generateAIResponseStreamWithEvents
} from '../aiService.js'
import type { Message } from '../types/ipc.js'

/**
 * AI IPC Handlers
 *
 * Handles all AI-related IPC requests:
 * - Generate AI response (non-streaming)
 * - Generate AI response (streaming)
 * - Stop AI response stream
 * - Get Ollama models
 */

// Track active streams with their abort controllers
const activeStreams = new Map<
  string,
  { abortController: AbortController; sender: Electron.WebContents }
>()

/**
 * Generate AI response (non-streaming)
 */
export function registerGenerateAIResponseHandler(): void {
  ipcMain.handle(
    'generate-ai-response',
    async (
      _event,
      userMessage: string,
      conversationHistory: Message[],
      model: string,
      customInstructions?: string,
      webToolsEnabled: boolean = true,
      mcpConfig: Record<string, any> | null = null
    ): Promise<{ success: boolean; response?: string; error?: string }> => {
      try {
        const response = await generateAIResponse(
          userMessage,
          conversationHistory,
          model,
          customInstructions,
          webToolsEnabled,
          mcpConfig
        )
        return {
          success: true,
          response
        }
      } catch (error) {
        return {
          success: false,
          error:
            error instanceof Error
              ? error.message
              : 'Failed to generate response'
        }
      }
    }
  )
}

/**
 * Generate AI response with streaming (with tool call events)
 */
export function registerGenerateAIResponseStreamHandler(): void {
  ipcMain.handle(
    'generate-ai-response-stream',
    async (
      event,
      userMessage: string,
      conversationHistory: Message[],
      model: string,
      customInstructions?: string,
      webToolsEnabled: boolean = true,
      mcpConfig: Record<string, any> | null = null
    ): Promise<{ success: boolean; streamId?: string; error?: string }> => {
      const streamId = `${Date.now()}-${Math.random()
        .toString(36)
        .substr(2, 9)}`
      const sender = event.sender // Get the webContents that sent the request
      const abortController = new AbortController()

      // Register this stream
      activeStreams.set(streamId, { abortController, sender })

      // Start streaming in the background
      ;(async () => {
        try {
          let fullResponse = ''
          for await (const event of generateAIResponseStreamWithEvents(
            userMessage,
            conversationHistory,
            model,
            customInstructions,
            webToolsEnabled,
            mcpConfig,
            abortController.signal
          )) {
            // Check if stream was cancelled
            if (abortController.signal.aborted) {
              sender.send('ai-response-cancelled', streamId)
              activeStreams.delete(streamId)
              return
            }

            if (event.type === 'content') {
              fullResponse += event.chunk
              // Send content chunk to renderer
              sender.send('ai-response-chunk', streamId, event.chunk)
            } else if (event.type === 'tool_call') {
              // Send tool call event to renderer
              sender.send('ai-tool-call-event', streamId, event.event)
            }
          }
          // Send completion signal
          sender.send('ai-response-done', streamId, fullResponse)
          activeStreams.delete(streamId)
        } catch (error) {
          // Don't send error if stream was cancelled
          if (abortController.signal.aborted) {
            activeStreams.delete(streamId)
            return
          }

          sender.send(
            'ai-response-error',
            streamId,
            error instanceof Error
              ? error.message
              : 'Failed to generate response'
          )
          activeStreams.delete(streamId)
        }
      })()

      // Return immediately with stream ID (streaming happens in background)
      return {
        success: true,
        streamId
      }
    }
  )
}

/**
 * Stop an active AI response stream
 */
export function registerStopAIResponseStreamHandler(): void {
  ipcMain.handle(
    'stop-ai-response-stream',
    async (
      _event,
      streamId: string
    ): Promise<{ success: boolean; error?: string }> => {
      const stream = activeStreams.get(streamId)
      if (!stream) {
        return {
          success: false,
          error: 'Stream not found or already stopped'
        }
      }

      // Abort the stream
      stream.abortController.abort()
      activeStreams.delete(streamId)

      // Notify renderer that stream was cancelled
      stream.sender.send('ai-response-cancelled', streamId)

      return {
        success: true
      }
    }
  )
}

/**
 * Get Ollama models (proxy from renderer to avoid CORS)
 */
export function registerGetOllamaModelsHandler(): void {
  ipcMain.handle('get-ollama-models', async (): Promise<string[]> => {
    try {
      // Use 127.0.0.1 instead of localhost to avoid IPv6 issues
      const ollamaUrl = 'http://127.0.0.1:11434/api/tags'
      const response = await fetch(ollamaUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        throw new Error(
          `Ollama API error: ${response.status} ${response.statusText}`
        )
      }

      const data = await response.json()

      if (!data || !data.models || !Array.isArray(data.models)) {
        return []
      }

      const models = data.models
        .map((model: unknown) => {
          // Handle both {name: "model"} and "model" formats
          if (typeof model === 'string') {
            return model
          }
          if (typeof model === 'object' && model !== null) {
            const modelObj = model as { name?: string; model?: string }
            return modelObj.name || modelObj.model || ''
          }
          return ''
        })
        .filter((name: string) => name.length > 0)

      return models
    } catch (error) {
      console.error('Error getting Ollama models:', error)
      return []
    }
  })
}

/**
 * Register all AI handlers
 */
export function registerAIHandlers(): void {
  registerGenerateAIResponseHandler()
  registerGenerateAIResponseStreamHandler()
  registerStopAIResponseStreamHandler()
  registerGetOllamaModelsHandler()
}
