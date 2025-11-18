import type { Message } from '../types'

/**
 * Message Service
 *
 * Provides utility functions for creating and managing messages
 */

/**
 * Create a new user message
 */
export function createUserMessage(content: string): Message {
  return {
    id: crypto.randomUUID(),
    role: 'user',
    content,
    createdAt: new Date().toISOString()
  }
}

/**
 * Create a new assistant message (empty, for streaming)
 */
export function createAssistantMessage(): Message {
  return {
    id: crypto.randomUUID(),
    role: 'assistant',
    content: '',
    createdAt: new Date().toISOString()
  }
}

/**
 * Create an error message
 */
export function createErrorMessage(error: string | Error): Message {
  const errorMessage = error instanceof Error ? error.message : error
  return {
    id: crypto.randomUUID(),
    role: 'assistant',
    content: errorMessage,
    createdAt: new Date().toISOString()
  }
}

/**
 * Update message content
 */
export function updateMessageContent(
  message: Message,
  newContent: string
): Message {
  return {
    ...message,
    content: newContent,
    editedAt: message.role === 'user' ? new Date().toISOString() : undefined
  }
}

/**
 * Get the last user message from a conversation history
 */
export function getLastUserMessage(messages: Message[]): Message | undefined {
  return messages
    .slice()
    .reverse()
    .find(msg => msg.role === 'user')
}
