import { ipcMain } from 'electron'
import { getDatabase, persistDatabase } from '../database.js'
import type {
  ConversationSummary,
  ConversationData,
  ConversationRow,
  MessageRow,
  SaveConversationRequest
} from '../types/ipc.js'

/**
 * Conversation IPC Handlers
 * 
 * Handles all conversation-related IPC requests:
 * - Get all conversations
 * - Search conversations
 * - Get single conversation
 * - Save conversation
 * - Delete conversation
 */

/**
 * Get all conversations
 */
export function registerGetConversationsHandler(): void {
  ipcMain.handle('get-conversations', async (): Promise<ConversationSummary[]> => {
    try {
      const db = getDatabase()
      const stmt = db.prepare(
        'SELECT id, title, model, created_at, updated_at FROM conversations ORDER BY updated_at DESC'
      )

      const conversations: ConversationSummary[] = []

      while (stmt.step()) {
        const row = stmt.getAsObject() as ConversationRow
        conversations.push({
          id: row.id || '',
          title: row.title || '',
          model: row.model || null,
          createdAt: row.created_at || '',
          updatedAt: row.updated_at || ''
        })
      }

      stmt.free()
      return conversations
    } catch (error) {
      console.error('Error getting conversations:', error)
      return []
    }
  })
}

/**
 * Search conversations by title or message content
 */
export function registerSearchConversationsHandler(): void {
  ipcMain.handle(
    'search-conversations',
    async (_event, query: string): Promise<ConversationSummary[]> => {
      try {
        const db = getDatabase()

        // If query is empty, return all conversations (same as get-conversations)
        if (!query || query.trim().length === 0) {
          const stmt = db.prepare(
            'SELECT id, title, model, created_at, updated_at FROM conversations ORDER BY updated_at DESC'
          )

          const conversations: ConversationSummary[] = []

          while (stmt.step()) {
            const row = stmt.getAsObject() as ConversationRow
            conversations.push({
              id: row.id || '',
              title: row.title || '',
              model: row.model || null,
              createdAt: row.created_at || '',
              updatedAt: row.updated_at || ''
            })
          }

          stmt.free()
          return conversations
        }

        const searchTerm = `%${query.trim()}%`

        // Search conversations that match title OR have messages matching content
        // Using DISTINCT to avoid duplicates when a conversation has multiple matching messages
        const stmt = db.prepare(`
          SELECT DISTINCT c.id, c.title, c.model, c.created_at, c.updated_at
          FROM conversations c
          LEFT JOIN messages m ON c.id = m.conversation_id
          WHERE c.title LIKE ? COLLATE NOCASE
             OR m.content LIKE ? COLLATE NOCASE
          ORDER BY c.updated_at DESC
        `)

        stmt.bind([searchTerm, searchTerm])

        const conversations: ConversationSummary[] = []

        while (stmt.step()) {
          const row = stmt.getAsObject() as ConversationRow
          conversations.push({
            id: row.id || '',
            title: row.title || '',
            model: row.model || null,
            createdAt: row.created_at || '',
            updatedAt: row.updated_at || ''
          })
        }

        stmt.free()
        return conversations
      } catch (error) {
        console.error('Error searching conversations:', error)
        return []
      }
    }
  )
}

/**
 * Get a specific conversation with messages
 */
export function registerGetConversationHandler(): void {
  ipcMain.handle(
    'get-conversation',
    async (_event, conversationId: string): Promise<ConversationData | null> => {
      try {
        const db = getDatabase()

        // Get conversation
        const stmt = db.prepare(
          'SELECT id, title, model, created_at, updated_at FROM conversations WHERE id = ?'
        )
        stmt.bind([conversationId])

        // Step to the first row before getting the object
        if (!stmt.step()) {
          stmt.free()
          return null
        }

        const convResult = stmt.getAsObject() as ConversationRow
        stmt.free()

        if (!convResult.id) return null

        const conversation = {
          id: convResult.id,
          title: convResult.title || '',
          model: convResult.model || null,
          created_at: convResult.created_at || '',
          updated_at: convResult.updated_at || ''
        }

        // Get messages
        const msgStmt = db.prepare(
          'SELECT id, role, content, created_at, edited_at, tool_calls FROM messages WHERE conversation_id = ? ORDER BY created_at ASC'
        )
        msgStmt.bind([conversationId])
        const messages: Array<{
          id: string
          role: string
          content: string
          created_at: string
          edited_at: string | null
          tool_calls: string | null
        }> = []

        while (msgStmt.step()) {
          const row = msgStmt.getAsObject() as MessageRow & { tool_calls?: string | null }
          messages.push({
            id: row.id || '',
            role: row.role || '',
            content: row.content || '',
            created_at: row.created_at || '',
            edited_at: row.edited_at || null,
            tool_calls: row.tool_calls || null
          })
        }
        msgStmt.free()

        return {
          id: conversation.id,
          title: conversation.title,
          model: conversation.model,
          messages: messages.map(msg => {
            // Parse tool_calls from JSON if present
            let toolCalls = undefined
            if (msg.tool_calls) {
              try {
                toolCalls = JSON.parse(msg.tool_calls)
              } catch (e) {
                console.error('Error parsing tool_calls:', e)
              }
            }

            return {
              id: msg.id,
              role: msg.role as 'user' | 'assistant',
              content: msg.content,
              createdAt: msg.created_at,
              editedAt: msg.edited_at || undefined,
              toolCalls
            }
          }),
          createdAt: conversation.created_at,
          updatedAt: conversation.updated_at
        }
      } catch (error) {
        console.error('Error getting conversation:', error)
        return null
      }
    }
  )
}

/**
 * Save a conversation
 */
export function registerSaveConversationHandler(): void {
  ipcMain.handle(
    'save-conversation',
    async (
      _event,
      conversation: SaveConversationRequest | ConversationData
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        const db = getDatabase()
        const now = new Date().toISOString()

        // Insert or update conversation
        const convStmt = db.prepare(
          `INSERT INTO conversations (id, title, model, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             title = excluded.title,
             model = excluded.model,
             updated_at = excluded.updated_at`
        )
        convStmt.run([
          conversation.id,
          conversation.title,
          conversation.model || null,
          conversation.createdAt || now,
          now
        ])
        convStmt.free()

        // Delete existing messages
        const deleteStmt = db.prepare(
          'DELETE FROM messages WHERE conversation_id = ?'
        )
        deleteStmt.run([conversation.id])
        deleteStmt.free()

        // Insert messages
        const insertStmt = db.prepare(
          `INSERT INTO messages (id, conversation_id, role, content, created_at, edited_at, tool_calls)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )

        for (const msg of conversation.messages || []) {
          // Serialize toolCalls to JSON if present
          const toolCallsJson = msg.toolCalls && msg.toolCalls.length > 0
            ? JSON.stringify(msg.toolCalls)
            : null

          insertStmt.run([
            msg.id,
            conversation.id,
            msg.role,
            msg.content,
            msg.createdAt,
            msg.editedAt || null,
            toolCallsJson
          ])
        }

        insertStmt.free()
        persistDatabase()

        return { success: true }
      } catch (error) {
        console.error('Error saving conversation:', error)
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        }
      }
    }
  )
}

/**
 * Delete a conversation
 */
export function registerDeleteConversationHandler(): void {
  ipcMain.handle(
    'delete-conversation',
    async (
      _event,
      conversationId: string
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        const db = getDatabase()
        // Messages will be deleted automatically due to CASCADE
        const stmt = db.prepare('DELETE FROM conversations WHERE id = ?')
        stmt.run([conversationId])
        stmt.free()
        persistDatabase()
        return { success: true }
      } catch (error) {
        console.error('Error deleting conversation:', error)
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        }
      }
    }
  )
}

/**
 * Register all conversation handlers
 */
export function registerConversationHandlers(): void {
  registerGetConversationsHandler()
  registerSearchConversationsHandler()
  registerGetConversationHandler()
  registerSaveConversationHandler()
  registerDeleteConversationHandler()
}

