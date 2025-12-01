import { registerConversationHandlers } from './conversationHandlers.js'
import { registerAIHandlers } from './aiHandlers.js'
import { registerSTTHandlers } from './sttHandlers.js'
import { registerSearXNGHandlers } from './searxngHandlers.js'
import { registerFileHandlers } from './fileHandlers.js'

/**
 * IPC Handlers Registration
 *
 * Centralized registration point for all IPC handlers
 */

/**
 * Register all IPC handlers
 */
export function registerAllHandlers(): void {
  registerConversationHandlers()
  registerAIHandlers()
  registerSTTHandlers()
  registerSearXNGHandlers()
  registerFileHandlers()
}
