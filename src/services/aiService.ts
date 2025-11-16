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
  customInstructions?: string
): Promise<string> {
  try {
    const result = await window.electronAPI.generateAIResponse(
      userMessage,
      conversationHistory,
      model,
      customInstructions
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
 */
export async function generateAIResponseStream(
  userMessage: string,
  conversationHistory: Message[],
  model: string = 'llama2',
  onChunk?: (chunk: string) => void,
  customInstructions?: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    let fullResponse = ''

    window.electronAPI.generateAIResponseStream(
      userMessage,
      conversationHistory,
      model,
      customInstructions || undefined,
      // onChunk - called for each chunk as it arrives
      (chunk: string) => {
        fullResponse += chunk
        onChunk?.(chunk)
      },
      // onDone - called when streaming is complete
      (finalResponse: string) => {
        resolve(finalResponse)
      },
      // onError - called if there's an error
      (error: string) => {
        reject(new Error(error))
      }
    )
  })
}
