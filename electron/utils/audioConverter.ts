/**
 * Audio Converter Utility
 * 
 * Converts WebM audio to WAV format using FFmpeg binary.
 * Uses child_process to call ffmpeg directly for better reliability.
 */

import { execFile } from 'child_process'
import { promisify } from 'util'
import { writeFileSync, unlinkSync, readFileSync, existsSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'

const execFileAsync = promisify(execFile)

/**
 * Find FFmpeg binary path
 */
function findFFmpegPath(): string {
  // Common FFmpeg locations
  const possiblePaths = [
    'ffmpeg', // In PATH
    '/usr/local/bin/ffmpeg',
    '/opt/homebrew/bin/ffmpeg', // Homebrew on Apple Silicon
    '/usr/bin/ffmpeg',
    'C:\\ffmpeg\\bin\\ffmpeg.exe', // Windows
    'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe' // Windows alternative
  ]

  // First try 'ffmpeg' in PATH (most common)
  return 'ffmpeg'
}

/**
 * Convert WebM audio to WAV format (16kHz, mono, PCM 16-bit)
 * @param inputBuffer - WebM audio data as Buffer or ArrayBuffer
 * @returns Promise that resolves to WAV audio data as Buffer
 */
export async function convertWebMToWAV(
  inputBuffer: ArrayBuffer | Buffer
): Promise<Buffer> {
  // Convert ArrayBuffer to Buffer if needed
  const buffer =
    inputBuffer instanceof ArrayBuffer
      ? Buffer.from(inputBuffer)
      : inputBuffer

  // Create temporary file paths
  const tempWebmPath = join(
    tmpdir(),
    `whisper-input-${Date.now()}-${Math.random().toString(36).substr(2, 9)}.webm`
  )
  const tempWavPath = join(
    tmpdir(),
    `whisper-output-${Date.now()}-${Math.random().toString(36).substr(2, 9)}.wav`
  )

  try {
    // Write input buffer to temporary WebM file
    writeFileSync(tempWebmPath, buffer)

    // Find FFmpeg binary
    const ffmpegPath = findFFmpegPath()

    // FFmpeg command arguments:
    // -i: input file
    // -ar 16000: sample rate 16kHz
    // -ac 1: mono channel
    // -c:a pcm_s16le: PCM 16-bit little-endian codec
    // -y: overwrite output file if exists
    // -f wav: output format WAV
    const args = [
      '-i',
      tempWebmPath,
      '-ar',
      '16000',
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
      '-y', // Overwrite output file
      '-f',
      'wav',
      tempWavPath
    ]

    // Execute FFmpeg
    console.log(`Converting audio: ${tempWebmPath} -> ${tempWavPath}`)
    await execFileAsync(ffmpegPath, args, {
      timeout: 30000 // 30 second timeout
    })

    // Verify output file exists
    if (!existsSync(tempWavPath)) {
      throw new Error('FFmpeg conversion failed: output file not created')
    }

    // Read the converted WAV file
    const wavBuffer = readFileSync(tempWavPath)

    return wavBuffer
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error'

    // Check if FFmpeg is not found
    if (
      errorMessage.includes('ENOENT') ||
      errorMessage.includes('not found') ||
      errorMessage.includes('spawn ffmpeg')
    ) {
      throw new Error(
        'FFmpeg not found. Please install FFmpeg: brew install ffmpeg (macOS) or download from https://ffmpeg.org'
      )
    }

    throw new Error(`Audio conversion failed: ${errorMessage}`)
  } finally {
    // Clean up temporary files
    try {
      if (existsSync(tempWebmPath)) {
        unlinkSync(tempWebmPath)
      }
      if (existsSync(tempWavPath)) {
        unlinkSync(tempWavPath)
      }
    } catch (cleanupError) {
      console.warn('Failed to cleanup temp files:', cleanupError)
    }
  }
}

