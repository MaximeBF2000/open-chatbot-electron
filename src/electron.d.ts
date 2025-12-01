// Global type definitions for Electron API exposed via preload script

export interface ElectronAPI {
  // Conversation management
  getConversations: () => Promise<any[]>
  getConversation: (id: string) => Promise<any | null>
  saveConversation: (
    conversation: any
  ) => Promise<{ success: boolean; error?: string }>
  deleteConversation: (
    id: string
  ) => Promise<{ success: boolean; error?: string }>
  searchConversations: (query: string) => Promise<any[]>
  // Ollama models
  getOllamaModels: () => Promise<string[]>
  // AI service
  generateAIResponse: (
    userMessage: string,
    conversationHistory: any[],
    model: string,
    customInstructions?: string,
    webToolsEnabled?: boolean,
    mcpConfig?: any
  ) => Promise<{ success: boolean; response?: string; error?: string }>
  // Streaming AI response
  generateAIResponseStream: (
    userMessage: string,
    conversationHistory: any[],
    model: string,
    customInstructions: string | undefined,
    webToolsEnabled: boolean,
    mcpConfig: any,
    onChunk: (chunk: string) => void,
    onDone: (fullResponse: string) => void,
    onError: (error: string) => void,
    onToolCall?: (event: {
      type: 'tool_call_start' | 'tool_call_end' | 'tool_call_error'
      toolName: string
      toolCallId: string
      args?: Record<string, any>
      result?: string
      error?: string
    }) => void
  ) => void
  // Speech-to-text
  transcribeAudio: (audioBuffer: ArrayBuffer) => Promise<{
    success: boolean
    text?: string
    segments?: any[]
    error?: string
  }>
  // SearXNG management
  getSearXNGStatus: () => Promise<{
    status: string
    dockerAvailable: boolean
    searxngRunning: boolean
    error?: string
  }>
  startSearXNG: () => Promise<{ success: boolean; error?: string }>
  stopSearXNG: () => Promise<{ success: boolean; error?: string }>
  onSearXNGStatusUpdate: (
    callback: (state: {
      status: string
      dockerAvailable: boolean
      searxngRunning: boolean
      error?: string
    }) => void
  ) => () => void
  // File processing
  processFileFromBase64: (
    base64Data: string,
    filename: string,
    mimeType: string
  ) => Promise<{
    success: boolean
    content?: string
    thumbnail?: string
    error?: string
  }>
  extractImageText: (
    imageBase64: string,
    filename: string
  ) => Promise<{
    success: boolean
    text?: string
    error?: string
  }>
  checkOCRAvailability: () => Promise<{ available: boolean }>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}

export {}
