export interface ToolCall {
  id: string
  toolName: string
  args?: Record<string, any>
  status: 'calling' | 'completed' | 'error'
  result?: string
  error?: string
}

export interface FileAttachment {
  id: string
  name: string
  type: string
  size: number
  data: string // Base64 encoded file data
  processedContent?: string // Processed/parsed content for LLM
  thumbnail?: string // Base64 thumbnail for images
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  editedAt?: string
  toolCalls?: ToolCall[]
  attachments?: FileAttachment[]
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
