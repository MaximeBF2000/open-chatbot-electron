import { app, BrowserWindow, ipcMain, Menu } from 'electron'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import {
  initDatabase,
  getDatabase,
  closeDatabase,
  persistDatabase
} from './database.js'
import { generateAIResponse, generateAIResponseStream } from './aiService.js'
import { sttService } from './sttService.js'

// ES module compatibility
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Keep a global reference of the window object
let mainWindow: BrowserWindow | null = null

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

// Close database when app quits
app.on('will-quit', async () => {
  closeDatabase()
  await sttService.dispose()
})

function createWindow() {
  // Determine preload path - use absolute path
  const preloadPath = join(__dirname, 'preload.js')

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#ffffff',
    frame: true,
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      devTools: true // Enable DevTools but don't auto-open
    }
  })

  // Enable right-click context menu with Inspect Element
  mainWindow.webContents.on('context-menu', (_, props) => {
    const { x, y } = props

    Menu.buildFromTemplate([
      {
        label: 'Inspect Element',
        click: () => {
          mainWindow?.webContents.inspectElement(x, y)
        }
      }
    ]).popup({ window: mainWindow || undefined })
  })

  // Load the app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    // Don't auto-open DevTools - user can right-click to inspect
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// IPC Handlers for conversation management

// Get all conversations
ipcMain.handle('get-conversations', async () => {
  try {
    const db = getDatabase()
    const stmt = db.prepare(
      'SELECT id, title, model, created_at, updated_at FROM conversations ORDER BY updated_at DESC'
    )

    const conversations: Array<{
      id: string
      title: string
      model: string | null
      createdAt: string
      updatedAt: string
    }> = []

    while (stmt.step()) {
      const row = stmt.getAsObject() as {
        id?: string
        title?: string
        model?: string
        created_at?: string
        updated_at?: string
      }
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
    return []
  }
})

// Search conversations by title or message content
ipcMain.handle('search-conversations', async (_, query: string) => {
  try {
    const db = getDatabase()

    // If query is empty, return all conversations (same as get-conversations)
    if (!query || query.trim().length === 0) {
      const stmt = db.prepare(
        'SELECT id, title, model, created_at, updated_at FROM conversations ORDER BY updated_at DESC'
      )

      const conversations: Array<{
        id: string
        title: string
        model: string | null
        createdAt: string
        updatedAt: string
      }> = []

      while (stmt.step()) {
        const row = stmt.getAsObject() as {
          id?: string
          title?: string
          model?: string
          created_at?: string
          updated_at?: string
        }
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

    const conversations: Array<{
      id: string
      title: string
      model: string | null
      createdAt: string
      updatedAt: string
    }> = []

    while (stmt.step()) {
      const row = stmt.getAsObject() as {
        id?: string
        title?: string
        model?: string
        created_at?: string
        updated_at?: string
      }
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
})

// Get a specific conversation with messages
ipcMain.handle('get-conversation', async (_, conversationId: string) => {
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

    const convResult = stmt.getAsObject() as {
      id?: string
      title?: string
      model?: string
      created_at?: string
      updated_at?: string
    }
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
      'SELECT id, role, content, created_at, edited_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC'
    )
    msgStmt.bind([conversationId])
    const messages: Array<{
      id: string
      role: string
      content: string
      created_at: string
      edited_at: string | null
    }> = []

    while (msgStmt.step()) {
      const row = msgStmt.getAsObject() as {
        id?: string
        role?: string
        content?: string
        created_at?: string
        edited_at?: string
      }
      messages.push({
        id: row.id || '',
        role: row.role || '',
        content: row.content || '',
        created_at: row.created_at || '',
        edited_at: row.edited_at || null
      })
    }
    msgStmt.free()

    return {
      id: conversation.id,
      title: conversation.title,
      model: conversation.model,
      messages: messages.map(msg => ({
        id: msg.id,
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
        createdAt: msg.created_at,
        editedAt: msg.edited_at || undefined
      })),
      createdAt: conversation.created_at,
      updatedAt: conversation.updated_at
    }
  } catch (error) {
    return null
  }
})

// Save a conversation
ipcMain.handle('save-conversation', async (_, conversation: any) => {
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
      `INSERT INTO messages (id, conversation_id, role, content, created_at, edited_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )

    for (const msg of conversation.messages || []) {
      insertStmt.run([
        msg.id,
        conversation.id,
        msg.role,
        msg.content,
        msg.createdAt,
        msg.editedAt || null
      ])
    }

    insertStmt.free()
    persistDatabase()

    return { success: true }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

// Delete a conversation
ipcMain.handle('delete-conversation', async (_, conversationId: string) => {
  try {
    const db = getDatabase()
    // Messages will be deleted automatically due to CASCADE
    const stmt = db.prepare('DELETE FROM conversations WHERE id = ?')
    stmt.run([conversationId])
    stmt.free()
    persistDatabase()
    return { success: true }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

// Generate AI response
ipcMain.handle(
  'generate-ai-response',
  async (
    _,
    userMessage: string,
    conversationHistory: any[],
    model: string,
    customInstructions?: string
  ) => {
    try {
      const response = await generateAIResponse(
        userMessage,
        conversationHistory,
        model,
        customInstructions
      )
      return { success: true, response }
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Failed to generate response'
      }
    }
  }
)

// Generate AI response with streaming
ipcMain.handle(
  'generate-ai-response-stream',
  async (
    event,
    userMessage: string,
    conversationHistory: any[],
    model: string,
    customInstructions?: string
  ) => {
    const streamId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    const sender = event.sender // Get the webContents that sent the request

    // Start streaming in the background
    ;(async () => {
      try {
        let fullResponse = ''
        for await (const chunk of generateAIResponseStream(
          userMessage,
          conversationHistory,
          model,
          customInstructions
        )) {
          fullResponse += chunk
          // Send chunk to renderer immediately as it arrives
          sender.send('ai-response-chunk', streamId, chunk)
        }
        // Send completion signal
        sender.send('ai-response-done', streamId, fullResponse)
      } catch (error) {
        sender.send(
          'ai-response-error',
          streamId,
          error instanceof Error ? error.message : 'Failed to generate response'
        )
      }
    })()

    // Return immediately with stream ID (streaming happens in background)
    return { success: true, streamId }
  }
)

// Get Ollama models (proxy from renderer to avoid CORS)
ipcMain.handle('get-ollama-models', async () => {
  try {
    // Use 127.0.0.1 instead of localhost to avoid IPv6 issues
    const ollamaUrl = 'http://127.0.0.1:11434/api/tags'
    const response = await fetch(ollamaUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    })

    if (!response.ok) {
      throw new Error(
        `Ollama API error: ${response.status} ${response.statusText}`
      )
    }

    const data = await response.json()

    if (!data || !data.models || !Array.isArray(data.models)) {
      return []
    }

    const models = data.models
      .map((model: any) => {
        // Handle both {name: "model"} and "model" formats
        return typeof model === 'string'
          ? model
          : model.name || model.model || ''
      })
      .filter((name: string) => name.length > 0)

    return models
  } catch (error) {
    return []
  }
})

// Transcribe audio using STT service
ipcMain.handle('transcribe-audio', async (_, audioBuffer: ArrayBuffer) => {
  try {
    // Convert ArrayBuffer to Buffer for Node.js
    const buffer = Buffer.from(audioBuffer)

    // Transcribe the audio
    const result = await sttService.transcribe(buffer)

    return {
      success: true,
      text: result.text,
      segments: result.segments
    }
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Failed to transcribe audio'
    }
  }
})

// App lifecycle
app.whenReady().then(async () => {
  await initDatabase()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
