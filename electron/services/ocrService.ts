/**
 * OCR Service
 *
 * Uses Ollama's deepseek-ocr model to extract text from images.
 * Falls back gracefully if the model is unavailable.
 */

import { writeFileSync, unlinkSync, mkdirSync, existsSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { randomUUID } from 'crypto'

const OLLAMA_BASE_URL = 'http://127.0.0.1:11434'
const OCR_MODEL = 'deepseek-ocr:latest'

export interface OCRResult {
  success: boolean
  text?: string
  error?: string
}

/**
 * Get temporary directory for storing images
 */
function getTempDir(): string {
  const tempDir = join(tmpdir(), 'open-chatbot', 'images')
  if (!existsSync(tempDir)) {
    mkdirSync(tempDir, { recursive: true })
  }
  return tempDir
}

/**
 * Check if OCR model is available
 */
export async function checkOCRAvailability(): Promise<boolean> {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`)
    if (!response.ok) {
      return false
    }

    const data = await response.json()
    if (!data || !data.models || !Array.isArray(data.models)) {
      return false
    }

    // Check if deepseek-ocr model is available
    const models = data.models.map((model: any) => {
      if (typeof model === 'string') return model
      return model.name || model.model || ''
    })

    return models.some((name: string) => name.includes('deepseek-ocr'))
  } catch (error) {
    console.error('[OCR Service] Error checking OCR availability:', error)
    return false
  }
}

/**
 * Extract text from image using OCR
 * Saves image to disk temporarily, processes with deepseek-ocr, then deletes temp file
 */
export async function extractTextFromImage(
  imageBuffer: Buffer,
  filename: string
): Promise<OCRResult> {
  let tempFilePath: string | null = null

  try {
    // Check if OCR model is available
    const isAvailable = await checkOCRAvailability()
    if (!isAvailable) {
      return {
        success: false,
        error: 'OCR model unavailable'
      }
    }

    // Save image to temporary file
    const tempDir = getTempDir()
    const fileExtension = filename.split('.').pop() || 'png'
    tempFilePath = join(tempDir, `${randomUUID()}.${fileExtension}`)

    console.log('[OCR Service] Saving image to temp file:', tempFilePath)
    writeFileSync(tempFilePath, imageBuffer)

    // Convert buffer to base64 for Ollama API
    const base64Data = imageBuffer.toString('base64')

    // Create detailed prompt for OCR
    const prompt = `Analyze this image in extreme detail. Your task is to:

1. Describe everything you see in the image with as much detail as possible - include colors, shapes, objects, people, scenes, layouts, positions, sizes, and any visual elements.

2. Extract ALL text found in the image word-for-word, exactly as it appears. Include:
   - Any visible text, labels, captions, or annotations
   - Numbers, dates, times, or measurements
   - Text in any language
   - Text in any orientation (horizontal, vertical, diagonal)
   - Text of any size

3. Describe the context and meaning of what you see.

4. If there are diagrams, charts, graphs, or structured data, describe both the visual representation and extract any text/data within them.

Be thorough, precise, and comprehensive. Format your response clearly, separating the detailed description from the extracted text if helpful.`

    console.log('[OCR Service] Calling Ollama API with deepseek-ocr model')

    // Call Ollama API for OCR
    const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: OCR_MODEL,
        prompt: prompt,
        images: [base64Data],
        stream: false
      })
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(
        '[OCR Service] Ollama API error:',
        response.status,
        errorText
      )
      return {
        success: false,
        error: `OCR API error: ${response.status} ${errorText}`
      }
    }

    const data = await response.json()
    const extractedText = data.response || ''

    console.log(
      '[OCR Service] OCR completed successfully, extracted',
      extractedText.length,
      'characters'
    )

    return {
      success: true,
      text: extractedText.trim()
    }
  } catch (error) {
    console.error('[OCR Service] Error extracting text from image:', error)
    const errorMessage =
      error instanceof Error
        ? error.message
        : error instanceof Object
        ? JSON.stringify(error)
        : String(error)

    console.error('[OCR Service] Error details:', {
      message: errorMessage,
      type: typeof error,
      error: error
    })

    return {
      success: false,
      error: `OCR processing failed: ${errorMessage}`
    }
  } finally {
    // Always delete the temporary file
    if (tempFilePath) {
      try {
        unlinkSync(tempFilePath)
        console.log('[OCR Service] Deleted temp file:', tempFilePath)
      } catch (deleteError) {
        console.error('[OCR Service] Error deleting temp file:', deleteError)
      }
    }
  }
}
