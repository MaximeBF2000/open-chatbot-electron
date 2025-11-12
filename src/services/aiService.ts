import type { Message } from '../types'

/**
 * AI Service - Ollama Integration
 *
 * This service handles communication with Ollama API.
 * Default Ollama endpoint: http://127.0.0.1:11434
 * Using 127.0.0.1 instead of localhost to avoid IPv6 connection issues
 */

const OLLAMA_BASE_URL = 'http://127.0.0.1:11434'

/**
 * Get available Ollama models
 *
 * @returns Promise<string[]> - List of available model names
 */
export async function getOllamaModels(): Promise<string[]> {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`)

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`)
    }

    const data = await response.json()
    return data.models?.map((model: any) => model.name) || []
  } catch (error) {
    console.error('Error fetching Ollama models:', error)
    return []
  }
}

/**
 * Check if Ollama is available
 *
 * @returns Promise<boolean> - Whether Ollama is running and accessible
 */
export async function checkOllamaAvailability(): Promise<boolean> {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(3000) // 3 second timeout
    })
    return response.ok
  } catch (error) {
    console.error('Ollama availability check failed:', error)
    return false
  }
}

/**
 * Generate an AI response using Ollama
 *
 * @param userMessage - The current user message
 * @param conversationHistory - Previous messages in the conversation
 * @param model - The Ollama model to use (e.g., 'llama2', 'mistral', etc.)
 * @returns Promise<string> - The AI-generated response
 */
export async function generateAIResponse(
  userMessage: string,
  conversationHistory: Message[],
  model: string = 'llama2'
): Promise<string> {
  try {
    // Build the prompt from conversation history
    // conversationHistory contains all previous messages (excluding the current user message)
    // userMessage is the current message we want a response to
    const allMessages = [
      ...conversationHistory.map(msg => ({
        role: msg.role,
        content: msg.content
      })),
      {
        role: 'user',
        content: userMessage
      }
    ]

    // Convert to Ollama chat format
    const prompt =
      allMessages
        .map(msg => {
          if (msg.role === 'user') {
            return `User: ${msg.content}`
          } else {
            return `Assistant: ${msg.content}`
          }
        })
        .join('\n\n') + '\n\nAssistant:'

    const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: model,
        prompt: prompt,
        stream: false,
        context: [] // Ollama will manage context
      })
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Ollama API error: ${response.status} ${errorText}`)
    }

    const data = await response.json()

    if (!data.response) {
      throw new Error('No response from Ollama')
    }

    return data.response.trim()
  } catch (error) {
    console.error('Error generating AI response:', error)

    if (error instanceof Error) {
      // Check if it's a connection error
      if (
        error.message.includes('fetch') ||
        error.message.includes('ECONNREFUSED')
      ) {
        throw new Error(
          'Cannot connect to Ollama. Please make sure Ollama is running on http://127.0.0.1:11434'
        )
      }
      throw error
    }

    throw new Error('Failed to generate AI response')
  }
}

/**
 * Generate AI response with streaming (for future use)
 *
 * @param userMessage - The current user message
 * @param conversationHistory - Previous messages in the conversation
 * @param model - The Ollama model to use
 * @param onChunk - Callback for each chunk of the response
 * @returns Promise<string> - The complete AI-generated response
 */
export async function generateAIResponseStream(
  userMessage: string,
  conversationHistory: Message[],
  model: string = 'llama2',
  onChunk?: (chunk: string) => void
): Promise<string> {
  try {
    const messages = [
      ...conversationHistory.map(msg => ({
        role: msg.role,
        content: msg.content
      })),
      {
        role: 'user',
        content: userMessage
      }
    ]

    const prompt =
      messages
        .map(msg => {
          if (msg.role === 'user') {
            return `User: ${msg.content}`
          } else {
            return `Assistant: ${msg.content}`
          }
        })
        .join('\n\n') + '\n\nAssistant:'

    const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: model,
        prompt: prompt,
        stream: true
      })
    })

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`)
    }

    const reader = response.body?.getReader()
    const decoder = new TextDecoder()
    let fullResponse = ''

    if (!reader) {
      throw new Error('No response body')
    }

    while (true) {
      const { done, value } = await reader.read()

      if (done) break

      const chunk = decoder.decode(value, { stream: true })
      const lines = chunk.split('\n').filter(line => line.trim())

      for (const line of lines) {
        try {
          const data = JSON.parse(line)
          if (data.response) {
            fullResponse += data.response
            onChunk?.(data.response)
          }
        } catch (e) {
          // Skip invalid JSON lines
        }
      }
    }

    return fullResponse.trim()
  } catch (error) {
    console.error('Error generating AI response (streaming):', error)
    throw error
  }
}
