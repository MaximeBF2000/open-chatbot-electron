import { contextBridge, ipcRenderer } from 'electron'

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Conversation management
  getConversations: () => ipcRenderer.invoke('get-conversations'),
  getConversation: (id: string) => ipcRenderer.invoke('get-conversation', id),
  saveConversation: (conversation: any) =>
    ipcRenderer.invoke('save-conversation', conversation),
  deleteConversation: (id: string) =>
    ipcRenderer.invoke('delete-conversation', id),
  searchConversations: (query: string) =>
    ipcRenderer.invoke('search-conversations', query),
  // Ollama models
  getOllamaModels: () => ipcRenderer.invoke('get-ollama-models'),
  // AI service
  generateAIResponse: (
    userMessage: string,
    conversationHistory: any[],
    model: string,
    customInstructions?: string
  ) =>
    ipcRenderer.invoke(
      'generate-ai-response',
      userMessage,
      conversationHistory,
      model,
      customInstructions
    ),
  // Speech-to-text
  transcribeAudio: (audioBuffer: ArrayBuffer) =>
    ipcRenderer.invoke('transcribe-audio', audioBuffer),
  // Streaming AI response
  generateAIResponseStream: (
    userMessage: string,
    conversationHistory: any[],
    model: string,
    customInstructions: string | undefined,
    onChunk: (chunk: string) => void,
    onDone: (fullResponse: string) => void,
    onError: (error: string) => void
  ) => {
    // Start the stream
    ipcRenderer
      .invoke(
        'generate-ai-response-stream',
        userMessage,
        conversationHistory,
        model,
        customInstructions
      )
      .then(
        (result: { success: boolean; streamId?: string; error?: string }) => {
          if (!result.success) {
            onError(result.error || 'Failed to start stream')
            return
          }

          const streamId = result.streamId!

          // Set up listeners for this stream
          const chunkHandler = (_event: any, id: string, chunk: string) => {
            if (id === streamId) {
              onChunk(chunk)
            }
          }

          const doneHandler = (
            _event: any,
            id: string,
            fullResponse: string
          ) => {
            if (id === streamId) {
              // Clean up listeners
              ipcRenderer.removeListener('ai-response-chunk', chunkHandler)
              ipcRenderer.removeListener('ai-response-done', doneHandler)
              ipcRenderer.removeListener('ai-response-error', errorHandler)
              onDone(fullResponse)
            }
          }

          const errorHandler = (_event: any, id: string, error: string) => {
            if (id === streamId) {
              // Clean up listeners
              ipcRenderer.removeListener('ai-response-chunk', chunkHandler)
              ipcRenderer.removeListener('ai-response-done', doneHandler)
              ipcRenderer.removeListener('ai-response-error', errorHandler)
              onError(error)
            }
          }

          // Register listeners
          ipcRenderer.on('ai-response-chunk', chunkHandler)
          ipcRenderer.on('ai-response-done', doneHandler)
          ipcRenderer.on('ai-response-error', errorHandler)
        }
      )
      .catch(error => {
        onError(
          error instanceof Error ? error.message : 'Failed to start stream'
        )
      })
  }
})

// Type definitions for TypeScript
export type ElectronAPI = {
  getConversations: () => Promise<any[]>
  getConversation: (id: string) => Promise<any | null>
  saveConversation: (
    conversation: any
  ) => Promise<{ success: boolean; error?: string }>
  deleteConversation: (
    id: string
  ) => Promise<{ success: boolean; error?: string }>
  searchConversations: (query: string) => Promise<any[]>
  getOllamaModels: () => Promise<string[]>
  generateAIResponse: (
    userMessage: string,
    conversationHistory: any[],
    model: string,
    customInstructions?: string
  ) => Promise<{ success: boolean; response?: string; error?: string }>
  generateAIResponseStream: (
    userMessage: string,
    conversationHistory: any[],
    model: string,
    customInstructions: string | undefined,
    onChunk: (chunk: string) => void,
    onDone: (fullResponse: string) => void,
    onError: (error: string) => void
  ) => void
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
