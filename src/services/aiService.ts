import type { Message } from '../types'

/**
 * AI Service - IPC Wrapper
 *
 * This service wraps IPC calls to the Electron main process
 * where LangChain runs with full Node.js access.
 */

/**
 * Get available Ollama models
 */
export async function getOllamaModels(): Promise<string[]> {
  try {
    return await window.electronAPI.getOllamaModels()
  } catch (error) {
    return []
  }
}

/**
 * Check if Ollama is available
 */
export async function checkOllamaAvailability(): Promise<boolean> {
  try {
    const models = await getOllamaModels()
    return models.length > 0
  } catch (error) {
    return false
  }
}

/**
 * Generate an AI response using LangChain with Ollama (via IPC)
 */
export async function generateAIResponse(
  userMessage: string,
  conversationHistory: Message[],
  model: string = 'llama2',
  customInstructions?: string,
  webToolsEnabled: boolean = true,
  mcpConfig: any = null
): Promise<string> {
  try {
    const result = await window.electronAPI.generateAIResponse(
      userMessage,
      conversationHistory,
      model,
      customInstructions,
      webToolsEnabled,
      mcpConfig
    )

    if (!result.success) {
      throw new Error(result.error || 'Failed to generate AI response')
    }

    return result.response || 'No response generated'
  } catch (error) {
    if (error instanceof Error) throw error

    throw new Error('Failed to generate AI response')
  }
}

/**
 * Generate AI response with streaming (via IPC)
 * Uses real streaming - chunks are sent as they arrive from the main process
 * Returns a promise that resolves with the full response and a stop function
 */
export function generateAIResponseStream(
  userMessage: string,
  conversationHistory: Message[],
  model: string = 'llama2',
  onChunk?: (chunk: string) => void,
  customInstructions?: string,
  webToolsEnabled: boolean = true,
  mcpConfig: any = null,
  onToolCall?: (event: {
    type: 'tool_call_start' | 'tool_call_end' | 'tool_call_error'
    toolName: string
    toolCallId: string
    args?: Record<string, any>
    result?: string
    error?: string
  }) => void
): { promise: Promise<string>; stop: () => void } {
  let stopFunction: (() => void) | null = null
  let isStopped = false
  let resolvePromise: ((value: string) => void) | null = null
  let rejectPromise: ((error: Error) => void) | null = null

  const promise = new Promise<string>((resolve, reject) => {
    resolvePromise = resolve
    rejectPromise = reject
    let fullResponse = ''

    stopFunction = window.electronAPI.generateAIResponseStream(
      userMessage,
      conversationHistory,
      model,
      customInstructions || undefined,
      webToolsEnabled,
      mcpConfig,
      // onChunk - called for each chunk as it arrives
      (chunk: string) => {
        if (!isStopped) {
          fullResponse += chunk
          onChunk?.(chunk)
        }
      },
      // onDone - called when streaming is complete
      (finalResponse: string) => {
        if (!isStopped && resolvePromise) {
          resolvePromise(finalResponse)
        }
      },
      // onError - called if there's an error
      (error: string) => {
        if (!isStopped && rejectPromise) {
          rejectPromise(new Error(error))
        }
      },
      // onToolCall - called for tool call events
      (event: {
        type: 'tool_call_start' | 'tool_call_end' | 'tool_call_error'
        toolName: string
        toolCallId: string
        args?: Record<string, any>
        result?: string
        error?: string
      }) => {
        if (!isStopped) {
          onToolCall?.(event)
        }
      }
    )

    // Wrap the stop function to capture the current partial response
    const originalStop = stopFunction
    stopFunction = () => {
      if (!isStopped) {
        isStopped = true
        originalStop()
        // Resolve with current partial response (contains all chunks received so far)
        if (resolvePromise) {
          resolvePromise(fullResponse)
        }
      }
    }
  })

  const stop = () => {
    if (stopFunction && !isStopped) {
      stopFunction()
    }
  }

  return { promise, stop }
}
