export type ElectronAPI = {
    getConversations: () => Promise<any[]>;
    getConversation: (id: string) => Promise<any | null>;
    saveConversation: (conversation: any) => Promise<{
        success: boolean;
        error?: string;
    }>;
    deleteConversation: (id: string) => Promise<{
        success: boolean;
        error?: string;
    }>;
};
declare global {
    interface Window {
        electronAPI: ElectronAPI;
    }
}
