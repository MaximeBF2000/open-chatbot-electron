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
  // Ollama models
  getOllamaModels: () => ipcRenderer.invoke('get-ollama-models')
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
  getOllamaModels: () => Promise<string[]>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
