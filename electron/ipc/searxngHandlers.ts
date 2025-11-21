import { ipcMain } from 'electron'
import { searxngService, type SearXNGServiceState } from '../services/searxngService.js'

/**
 * SearXNG IPC Handlers
 *
 * Handles all SearXNG-related IPC requests:
 * - Get SearXNG status
 * - Start SearXNG
 * - Stop SearXNG
 * - Subscribe to status updates
 */

/**
 * Get current SearXNG status
 */
export function registerGetSearXNGStatusHandler(): void {
  ipcMain.handle('searxng:get-status', async (): Promise<SearXNGServiceState> => {
    return searxngService.getState()
  })
}

/**
 * Start SearXNG
 */
export function registerStartSearXNGHandler(): void {
  ipcMain.handle(
    'searxng:start',
    async (): Promise<{ success: boolean; error?: string }> => {
      return await searxngService.startSearXNG()
    }
  )
}

/**
 * Stop SearXNG
 */
export function registerStopSearXNGHandler(): void {
  ipcMain.handle(
    'searxng:stop',
    async (): Promise<{ success: boolean; error?: string }> => {
      return await searxngService.stopSearXNG()
    }
  )
}

/**
 * Subscribe to SearXNG status updates
 * Note: This uses a different pattern - we'll send updates via webContents.send
 */
export function registerSearXNGHandlers(): void {
  registerGetSearXNGStatusHandler()
  registerStartSearXNGHandler()
  registerStopSearXNGHandler()
}

