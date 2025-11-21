export interface ToolCall {
  id: string
  toolName: string
  args?: Record<string, any>
  status: 'calling' | 'completed' | 'error'
  result?: string
  error?: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  editedAt?: string
  toolCalls?: ToolCall[]
}

export interface Conversation {
  id: string
  title: string
  model: string | null
  messages: Message[]
  createdAt: string
  updatedAt: string
}

export interface ConversationSummary {
  id: string
  title: string
  model: string | null
  createdAt: string
  updatedAt: string
}
