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
    customInstructions?: string
  ) => Promise<{ success: boolean; response?: string; error?: string }>
  // Streaming AI response
  generateAIResponseStream: (
    userMessage: string,
    conversationHistory: any[],
    model: string,
    customInstructions: string | undefined,
    onChunk: (chunk: string) => void,
    onDone: (fullResponse: string) => void,
    onError: (error: string) => void
  ) => void
  // Speech-to-text
  transcribeAudio: (
    audioBuffer: ArrayBuffer
  ) => Promise<{
    success: boolean
    text?: string
    segments?: any[]
    error?: string
  }>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}

export {}

