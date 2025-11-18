import { ipcMain } from 'electron'
import { sttService } from '../sttService.js'
import type {
  TranscribeAudioRequest,
  TranscribeAudioResult,
  IPCResponse
} from '../types/ipc.js'

/**
 * Speech-to-Text IPC Handlers
 *
 * Handles all STT-related IPC requests:
 * - Transcribe audio
 */

/**
 * Transcribe audio using STT service
 */
export function registerTranscribeAudioHandler(): void {
  ipcMain.handle(
    'transcribe-audio',
    async (
      _event,
      audioBuffer: ArrayBuffer
    ): Promise<{
      success: boolean
      text?: string
      segments?: Array<{ start: number; end: number; text: string }>
      error?: string
    }> => {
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
        console.error('Error transcribing audio:', error)
        return {
          success: false,
          error:
            error instanceof Error
              ? error.message
              : 'Failed to transcribe audio'
        }
      }
    }
  )
}

/**
 * Register all STT handlers
 */
export function registerSTTHandlers(): void {
  registerTranscribeAudioHandler()
}
