import { contextBridge, ipcRenderer } from 'electron';
// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
    // Conversation management
    getConversations: function () { return ipcRenderer.invoke('get-conversations'); },
    getConversation: function (id) { return ipcRenderer.invoke('get-conversation', id); },
    saveConversation: function (conversation) {
        return ipcRenderer.invoke('save-conversation', conversation);
    },
    deleteConversation: function (id) {
        return ipcRenderer.invoke('delete-conversation', id);
    }
});
