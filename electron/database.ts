import initSqlJs, { Database as SqlJsDatabase } from 'sql.js'
import { join } from 'path'
import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'

let db: SqlJsDatabase | null = null
let SQL: any = null

/**
 * Get the database path
 */
function getDatabasePath(): string {
  // The following line gets the path to the user's application data directory,
  // which is a platform-specific folder used for storing app settings and data.
  // For example:
  //   - On Windows: C:\Users\<User>\AppData\Roaming\<YourApp>
  //   - On macOS: /Users/<User>/Library/Application Support/<YourApp>
  //   - On Linux: /home/<User>/.config/<YourApp>
  // This ensures that the database file is stored in a location appropriate for user-specific app data.
  const userDataPath = app.getPath('userData')
  const dbDir = join(userDataPath, 'data')

  // Ensure directory exists
  if (!existsSync(dbDir)) {
    mkdirSync(dbDir, { recursive: true })
  }

  return join(dbDir, 'chatbot.db')
}

/**
 * Initialize SQL.js and the database
 */
export async function initDatabase(): Promise<SqlJsDatabase> {
  if (db) {
    return db
  }

  // Initialize SQL.js
  if (!SQL) {
    SQL = await initSqlJs()
  }

  const dbPath = getDatabasePath()

  // Load existing database or create new one
  let buffer: Buffer | undefined
  if (existsSync(dbPath)) {
    try {
      buffer = readFileSync(dbPath)
    } catch (error) {
      console.error('Error reading database file:', error)
    }
  }

  db = new SQL.Database(buffer)

  if (!db) {
    throw new Error('Failed to initialize database')
  }

  // Create tables if they don't exist
  db.run(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      model TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)

  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      edited_at TEXT,
      tool_calls TEXT,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );
  `)

  // Add tool_calls column to existing databases (migration)
  try {
    db.run('ALTER TABLE messages ADD COLUMN tool_calls TEXT;')
  } catch (e) {
    // Column already exists, ignore error
  }

  // Create indexes
  try {
    db.run(
      'CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);'
    )
  } catch (e) {
    // Index might already exist
  }

  try {
    db.run(
      'CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);'
    )
  } catch (e) {
    // Index might already exist
  }

  try {
    db.run(
      'CREATE INDEX IF NOT EXISTS idx_conversations_updated_at ON conversations(updated_at);'
    )
  } catch (e) {
    // Index might already exist
  }

  // Save the database
  saveDatabase()

  return db
}

/**
 * Save the database to disk
 */
function saveDatabase(): void {
  if (!db) return

  try {
    const data = db.export()
    const buffer = Buffer.from(data)
    writeFileSync(getDatabasePath(), buffer)
  } catch (error) {
    console.error('Error saving database:', error)
  }
}

/**
 * Get the database instance
 */
export function getDatabase(): SqlJsDatabase {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.')
  }
  return db
}

/**
 * Save database changes to disk
 */
export function persistDatabase(): void {
  saveDatabase()
}

/**
 * Close the database connection
 */
export function closeDatabase(): void {
  if (db) {
    saveDatabase()
    db.close()
    db = null
  }
}
