/**
 * File Processing IPC Handlers
 *
 * Handles file upload, processing, and OCR operations
 */

import { ipcMain, dialog } from 'electron'
import { readFileSync } from 'fs'
import { processFile } from '../utils/fileProcessors.js'
import {
  extractTextFromImage,
  checkOCRAvailability
} from '../services/ocrService.js'

/**
 * Process uploaded file
 */
export function registerProcessFileHandler(): void {
  ipcMain.handle(
    'process-file',
    async (
      _event,
      filePath: string,
      filename: string,
      mimeType: string
    ): Promise<{
      success: boolean
      content?: string
      thumbnail?: string
      error?: string
    }> => {
      try {
        // Read file
        const buffer = readFileSync(filePath)

        // Process file based on type
        const processed = processFile(buffer, filename, mimeType)

        return {
          success: true,
          content: processed.content,
          thumbnail: processed.thumbnail
        }
      } catch (error) {
        console.error('[File Handler] Error processing file:', error)
        return {
          success: false,
          error:
            error instanceof Error ? error.message : 'Failed to process file'
        }
      }
    }
  )
}

/**
 * Process file from base64 data (for drag & drop)
 */
export function registerProcessFileFromBase64Handler(): void {
  ipcMain.handle(
    'process-file-from-base64',
    async (
      _event,
      base64Data: string,
      filename: string,
      mimeType: string
    ): Promise<{
      success: boolean
      content?: string
      thumbnail?: string
      error?: string
    }> => {
      try {
        // Remove data URL prefix if present
        const base64 = base64Data.includes(',')
          ? base64Data.split(',')[1]
          : base64Data

        // Convert base64 to buffer
        const buffer = Buffer.from(base64, 'base64')

        // Process file
        const processed = processFile(buffer, filename, mimeType)

        return {
          success: true,
          content: processed.content,
          thumbnail: processed.thumbnail
        }
      } catch (error) {
        console.error(
          '[File Handler] Error processing file from base64:',
          error
        )
        return {
          success: false,
          error:
            error instanceof Error ? error.message : 'Failed to process file'
        }
      }
    }
  )
}

/**
 * Extract text from image using OCR
 * Accepts base64 image data, converts to buffer, saves to temp file, processes, then deletes temp file
 */
export function registerExtractImageTextHandler(): void {
  ipcMain.handle(
    'extract-image-text',
    async (
      _event,
      imageBase64: string,
      filename: string
    ): Promise<{
      success: boolean
      text?: string
      error?: string
    }> => {
      try {
        console.log('[File Handler] Starting OCR extraction for:', filename)

        // Remove data URL prefix if present
        const base64 = imageBase64.includes(',')
          ? imageBase64.split(',')[1]
          : imageBase64

        if (!base64 || base64.length === 0) {
          console.error('[File Handler] Empty base64 data')
          return {
            success: false,
            error: 'Empty image data provided'
          }
        }

        // Convert base64 to buffer
        let buffer: Buffer
        try {
          buffer = Buffer.from(base64, 'base64')
          if (buffer.length === 0) {
            console.error(
              '[File Handler] Buffer conversion resulted in empty buffer'
            )
            return {
              success: false,
              error: 'Failed to convert image data to buffer'
            }
          }
        } catch (bufferError) {
          console.error(
            '[File Handler] Error converting base64 to buffer:',
            bufferError
          )
          return {
            success: false,
            error: `Failed to decode image data: ${
              bufferError instanceof Error
                ? bufferError.message
                : String(bufferError)
            }`
          }
        }

        console.log(
          '[File Handler] Buffer created, size:',
          buffer.length,
          'bytes'
        )

        // Extract text using OCR (this will save to temp file, process, and delete)
        const result = await extractTextFromImage(buffer, filename)

        if (!result.success) {
          console.error('[File Handler] OCR extraction failed:', result.error)
        } else {
          console.log('[File Handler] OCR extraction successful')
        }

        return result
      } catch (error) {
        console.error(
          '[File Handler] Unexpected error extracting image text:',
          error
        )
        const errorMessage =
          error instanceof Error
            ? error.message
            : error instanceof Object
            ? JSON.stringify(error)
            : String(error)

        return {
          success: false,
          error: `Unexpected error: ${errorMessage}`
        }
      }
    }
  )
}

/**
 * Check if OCR model is available
 */
export function registerCheckOCRAvailabilityHandler(): void {
  ipcMain.handle(
    'check-ocr-availability',
    async (): Promise<{ available: boolean }> => {
      try {
        const available = await checkOCRAvailability()
        return { available }
      } catch (error) {
        console.error('[File Handler] Error checking OCR availability:', error)
        return { available: false }
      }
    }
  )
}

/**
 * Register all file handlers
 */
export function registerFileHandlers(): void {
  registerProcessFileHandler()
  registerProcessFileFromBase64Handler()
  registerExtractImageTextHandler()
  registerCheckOCRAvailabilityHandler()
}
