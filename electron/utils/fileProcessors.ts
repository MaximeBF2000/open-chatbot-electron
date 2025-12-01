/**
 * File Processors
 *
 * Handles reading and processing different file types for LLM consumption.
 * Each processor converts file content into optimized text format.
 */

import { readFileSync } from 'fs'

export interface ProcessedFile {
  content: string
  thumbnail?: string // Base64 thumbnail for images
}

/**
 * Get file extension from filename
 */
function getFileExtension(filename: string): string {
  const parts = filename.split('.')
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : ''
}

/**
 * Check if file is an image
 */
function isImageFile(mimeType: string, filename: string): boolean {
  const imageMimeTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/bmp',
    'image/svg+xml'
  ]
  const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg']
  const ext = getFileExtension(filename)
  return imageMimeTypes.includes(mimeType) || imageExtensions.includes(ext)
}

/**
 * Process text file
 */
export function processTextFile(
  buffer: Buffer,
  filename: string
): ProcessedFile {
  const content = buffer.toString('utf-8')
  return {
    content: `[${filename}]\n\n${content}`
  }
}

/**
 * Process JSON file
 */
export function processJSONFile(
  buffer: Buffer,
  filename: string
): ProcessedFile {
  try {
    const jsonContent = JSON.parse(buffer.toString('utf-8'))
    const formatted = JSON.stringify(jsonContent, null, 2)
    return {
      content: `[${filename}]\n\n${formatted}`
    }
  } catch (error) {
    // If JSON parsing fails, return as text
    return processTextFile(buffer, filename)
  }
}

/**
 * Process CSV file
 */
export function processCSVFile(
  buffer: Buffer,
  filename: string
): ProcessedFile {
  const text = buffer.toString('utf-8')
  const lines = text.split('\n').filter(line => line.trim())

  if (lines.length === 0) {
    return {
      content: `[${filename}]\n\n(Empty file)`
    }
  }

  // Parse CSV (simple parser - handles basic cases)
  const rows: string[][] = []
  for (const line of lines) {
    // Simple CSV parsing (doesn't handle quoted fields with commas)
    const cells = line.split(',').map(cell => cell.trim())
    rows.push(cells)
  }

  // Format as table
  let formatted = `[${filename}]\n\n`
  if (rows.length > 0) {
    // Header row
    formatted += rows[0].join(' | ') + '\n'
    formatted += rows[0].map(() => '---').join(' | ') + '\n'
    // Data rows
    for (let i = 1; i < rows.length; i++) {
      formatted += rows[i].join(' | ') + '\n'
    }
  }

  return { content: formatted }
}

/**
 * Process image file (OCR will be handled separately via OCR service)
 * This just creates a thumbnail - the actual content will be processed by OCR
 */
export function processImageFile(
  buffer: Buffer,
  filename: string
): ProcessedFile {
  // Create thumbnail (resize to max 200x200 while maintaining aspect ratio)
  // For now, we'll use the full image as thumbnail (will be optimized later)
  const base64 = buffer.toString('base64')
  const mimeType = getImageMimeType(filename)
  const thumbnail = `data:${mimeType};base64,${base64}`

  // Return placeholder - OCR will update this with actual content
  return {
    content: `[Image: ${filename}]\n\n(Processing image with OCR...)`,
    thumbnail
  }
}

/**
 * Get MIME type for image based on extension
 */
function getImageMimeType(filename: string): string {
  const ext = getFileExtension(filename)
  const mimeTypes: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    bmp: 'image/bmp',
    svg: 'image/svg+xml'
  }
  return mimeTypes[ext] || 'image/png'
}

/**
 * Process PDF file (placeholder - requires PDF parsing library)
 */
export function processPDFFile(
  buffer: Buffer,
  filename: string
): ProcessedFile {
  // TODO: Add PDF parsing library (e.g., pdf-parse)
  return {
    content: `[${filename}]\n\n(PDF parsing not yet implemented. Please convert to text or image format.)`
  }
}

/**
 * Process any file based on its type
 */
export function processFile(
  buffer: Buffer,
  filename: string,
  mimeType: string
): ProcessedFile {
  const ext = getFileExtension(filename)

  // Handle images
  if (isImageFile(mimeType, filename)) {
    return processImageFile(buffer, filename)
  }

  // Handle text-based files
  switch (ext) {
    case 'txt':
    case 'md':
    case 'markdown':
      return processTextFile(buffer, filename)

    case 'json':
      return processJSONFile(buffer, filename)

    case 'csv':
      return processCSVFile(buffer, filename)

    case 'pdf':
      return processPDFFile(buffer, filename)

    default:
      // Try to process as text
      try {
        return processTextFile(buffer, filename)
      } catch {
        return {
          content: `[${filename}]\n\n(Binary file - cannot be processed as text)`
        }
      }
  }
}
