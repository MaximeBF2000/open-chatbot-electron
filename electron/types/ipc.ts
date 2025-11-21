/**
 * IPC Type Definitions
 *
 * Shared types for IPC communication between main and renderer processes
 */

/**
 * Tool call type
 */
export interface ToolCall {
  id: string
  toolName: string
  args?: Record<string, any>
  status: 'calling' | 'completed' | 'error'
  result?: string
  error?: string
}

/**
 * Message type (duplicated from src/types to avoid cross-project dependencies)
 */
export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  editedAt?: string
  toolCalls?: ToolCall[]
}

export interface ConversationSummary {
  id: string
  title: string
  model: string | null
  createdAt: string
  updatedAt: string
}

export interface ConversationData {
  id: string
  title: string
  model: string | null
  messages: Message[]
  createdAt: string
  updatedAt: string
}

export interface ConversationRow {
  id?: string
  title?: string
  model?: string
  created_at?: string
  updated_at?: string
}

export interface MessageRow {
  id?: string
  role?: string
  content?: string
  created_at?: string
  edited_at?: string | null
  tool_calls?: string | null
}

export interface SaveConversationRequest {
  id: string
  title: string
  model: string | null
  messages: Message[]
  createdAt?: string
  updatedAt?: string
}

export interface IPCResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
}

export interface GenerateAIResponseRequest {
  userMessage: string
  conversationHistory: Message[]
  model: string
  customInstructions?: string
}

export interface GenerateAIResponseResult {
  response: string
}

export interface TranscribeAudioRequest {
  audioBuffer: ArrayBuffer
}

export interface TranscribeAudioResult {
  text: string
  segments?: Array<{
    start: number
    end: number
    text: string
  }>
}
