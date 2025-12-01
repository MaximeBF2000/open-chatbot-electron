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
    customInstructions?: string,
    webToolsEnabled?: boolean,
    mcpConfig?: any
  ) =>
    ipcRenderer.invoke(
      'generate-ai-response',
      userMessage,
      conversationHistory,
      model,
      customInstructions,
      webToolsEnabled,
      mcpConfig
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
  ) => {
    let streamId: string | null = null
    let isCancelled = false

    // Start the stream
    ipcRenderer
      .invoke(
        'generate-ai-response-stream',
        userMessage,
        conversationHistory,
        model,
        customInstructions,
        webToolsEnabled,
        mcpConfig
      )
      .then(
        (result: { success: boolean; streamId?: string; error?: string }) => {
          if (!result.success) {
            onError(result.error || 'Failed to start stream')
            return
          }

          streamId = result.streamId!

          // Set up listeners for this stream
          const chunkHandler = (_event: any, id: string, chunk: string) => {
            if (id === streamId && !isCancelled) {
              onChunk(chunk)
            }
          }

          const toolCallHandler = (
            _event: any,
            id: string,
            toolCallEvent: {
              type: 'tool_call_start' | 'tool_call_end' | 'tool_call_error'
              toolName: string
              toolCallId: string
              args?: Record<string, any>
              result?: string
              error?: string
            }
          ) => {
            if (id === streamId && !isCancelled && onToolCall) {
              onToolCall(toolCallEvent)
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
              ipcRenderer.removeListener('ai-tool-call-event', toolCallHandler)
              ipcRenderer.removeListener('ai-response-done', doneHandler)
              ipcRenderer.removeListener('ai-response-error', errorHandler)
              ipcRenderer.removeListener(
                'ai-response-cancelled',
                cancelledHandler
              )
              if (!isCancelled) {
                onDone(fullResponse)
              }
            }
          }

          const errorHandler = (_event: any, id: string, error: string) => {
            if (id === streamId) {
              // Clean up listeners
              ipcRenderer.removeListener('ai-response-chunk', chunkHandler)
              ipcRenderer.removeListener('ai-tool-call-event', toolCallHandler)
              ipcRenderer.removeListener('ai-response-done', doneHandler)
              ipcRenderer.removeListener('ai-response-error', errorHandler)
              ipcRenderer.removeListener(
                'ai-response-cancelled',
                cancelledHandler
              )
              if (!isCancelled) {
                onError(error)
              }
            }
          }

          const cancelledHandler = (_event: any, id: string) => {
            if (id === streamId) {
              // Clean up listeners
              ipcRenderer.removeListener('ai-response-chunk', chunkHandler)
              ipcRenderer.removeListener('ai-tool-call-event', toolCallHandler)
              ipcRenderer.removeListener('ai-response-done', doneHandler)
              ipcRenderer.removeListener('ai-response-error', errorHandler)
              ipcRenderer.removeListener(
                'ai-response-cancelled',
                cancelledHandler
              )
            }
          }

          // Register listeners
          ipcRenderer.on('ai-response-chunk', chunkHandler)
          ipcRenderer.on('ai-tool-call-event', toolCallHandler)
          ipcRenderer.on('ai-response-done', doneHandler)
          ipcRenderer.on('ai-response-error', errorHandler)
          ipcRenderer.on('ai-response-cancelled', cancelledHandler)
        }
      )
      .catch(error => {
        onError(
          error instanceof Error ? error.message : 'Failed to start stream'
        )
      })

    // Return stop function
    return () => {
      if (streamId && !isCancelled) {
        isCancelled = true
        ipcRenderer.invoke('stop-ai-response-stream', streamId).catch(() => {
          // Ignore errors when stopping
        })
      }
    }
  },
  // Stop AI response stream
  stopAIResponseStream: (streamId: string) =>
    ipcRenderer.invoke('stop-ai-response-stream', streamId),
  // SearXNG management
  getSearXNGStatus: () => ipcRenderer.invoke('searxng:get-status'),
  startSearXNG: () => ipcRenderer.invoke('searxng:start'),
  stopSearXNG: () => ipcRenderer.invoke('searxng:stop'),
  // Listen for SearXNG status updates
  onSearXNGStatusUpdate: (
    callback: (state: {
      status: string
      dockerAvailable: boolean
      searxngRunning: boolean
      error?: string
    }) => void
  ) => {
    const handler = (_event: any, state: any) => callback(state)
    ipcRenderer.on('searxng:status-update', handler)
    return () => {
      ipcRenderer.removeListener('searxng:status-update', handler)
    }
  },
  // File processing
  processFileFromBase64: (
    base64Data: string,
    filename: string,
    mimeType: string
  ) =>
    ipcRenderer.invoke(
      'process-file-from-base64',
      base64Data,
      filename,
      mimeType
    ),
  extractImageText: (imageBase64: string, filename: string) =>
    ipcRenderer.invoke('extract-image-text', imageBase64, filename),
  checkOCRAvailability: () => ipcRenderer.invoke('check-ocr-availability')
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
    customInstructions?: string,
    webToolsEnabled?: boolean,
    mcpConfig?: any
  ) => Promise<{ success: boolean; response?: string; error?: string }>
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
  ) => () => void
  stopAIResponseStream: (
    streamId: string
  ) => Promise<{ success: boolean; error?: string }>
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
