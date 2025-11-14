/**
 * Speech-to-Text Service
 *
 * A reusable module for transcribing audio using Whisper models.
 * Uses smart-whisper (whisper.cpp bindings) for local, open-source STT.
 * Designed to be modular and extensible for future features like streaming.
 */

import { Whisper, manager } from 'smart-whisper'
import { decode } from 'node-wav'
import { readFileSync } from 'fs'
import { convertWebMToWAV } from './utils/audioConverter.js'

export interface STTOptions {
  model?: string
  language?: string
  task?: 'transcribe' | 'translate'
}

export interface TranscriptionResult {
  text: string
  segments?: Array<{
    start: number
    end: number
    text: string
  }>
}

class STTService {
  private whisper: Whisper | null = null
  private modelName: string
  private modelPath: string | null = null
  private isInitialized: boolean = false
  private initializationPromise: Promise<void> | null = null

  constructor(options: STTOptions = {}) {
    // Map model sizes to Whisper model names
    // smart-whisper uses model names like: tiny, base, small, medium, large, large-v2, large-v3
    const modelMap: Record<string, string> = {
      tiny: 'tiny',
      base: 'base',
      small: 'small',
      medium: 'medium',
      large: 'large',
      'large-v2': 'large-v2',
      'large-v3': 'large-v3'
    }

    const requestedModel = options.model || 'base'
    this.modelName = modelMap[requestedModel] || modelMap.base
  }

  /**
   * Download model if not exists using smart-whisper's model manager
   */
  private async ensureModelDownloaded(): Promise<string> {
    // Check if model already exists
    if (manager.check(this.modelName)) {
      const modelPath = manager.resolve(this.modelName)
      console.log(`Model already exists at: ${modelPath}`)
      return modelPath
    }

    console.log(`Downloading Whisper model: ${this.modelName}...`)
    try {
      // Use smart-whisper's manager to download the model
      // Models are stored in ~/.smart-whisper/models/ by default
      await manager.download(this.modelName)
      const modelPath = manager.resolve(this.modelName)
      console.log(`Model downloaded successfully to: ${modelPath}`)
      return modelPath
    } catch (error) {
      console.error('Error downloading model:', error)
      throw new Error(
        `Failed to download model: ${this.modelName}. ${
          error instanceof Error ? error.message : 'Unknown error'
        }`
      )
    }
  }

  /**
   * Initialize the Whisper model
   * This will download the model on first use (cached for subsequent uses)
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return
    }

    // If initialization is already in progress, wait for it
    if (this.initializationPromise) {
      return this.initializationPromise
    }

    this.initializationPromise = (async () => {
      try {
        console.log(`Initializing Whisper model: ${this.modelName}...`)

        // Ensure model is downloaded
        this.modelPath = await this.ensureModelDownloaded()

        // Initialize Whisper with the model
        // Use GPU if available (smart-whisper auto-detects on macOS)
        this.whisper = new Whisper(this.modelPath, {
          gpu: true // Auto-detects GPU on macOS, falls back to CPU
        })

        this.isInitialized = true
        console.log('Whisper model initialized successfully')
      } catch (error) {
        this.initializationPromise = null
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error'
        const errorStack = error instanceof Error ? error.stack : undefined
        console.error('STT initialization error:', errorMessage)
        if (errorStack) {
          console.error('Error stack:', errorStack)
        }
        console.error('Full error object:', error)
        throw new Error(
          `Failed to initialize STT model: ${errorMessage}. Model: ${this.modelName}`
        )
      }
    })()

    return this.initializationPromise
  }

  /**
   * Convert audio buffer to PCM format (16kHz, mono)
   * smart-whisper requires PCM audio data
   *
   * This function handles WebM to WAV conversion using FFmpeg binary
   */
  private async convertToPCM(
    audioBuffer: ArrayBuffer | Buffer
  ): Promise<Float32Array> {
    try {
      // Convert WebM to WAV using FFmpeg binary
      const wavBuffer = await convertWebMToWAV(audioBuffer)

      // Decode the WAV file to PCM
      const { sampleRate, channelData } = decode(wavBuffer)

      // Validate sample rate and channels
      if (sampleRate !== 16000) {
        throw new Error(
          `Invalid sample rate after conversion: ${sampleRate}. Expected 16000 Hz.`
        )
      }
      if (channelData.length !== 1) {
        throw new Error(
          `Invalid channel count after conversion: ${channelData.length}. Expected mono (1 channel).`
        )
      }

      return channelData[0]
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error'
      throw new Error(`Audio conversion failed: ${errorMsg}`)
    }
  }

  /**
   * Transcribe audio from a buffer
   * @param audioBuffer - Audio data as ArrayBuffer or Buffer
   * @param options - Transcription options
   */
  async transcribe(
    audioBuffer: ArrayBuffer | Buffer,
    options: STTOptions = {}
  ): Promise<TranscriptionResult> {
    if (!this.isInitialized) {
      await this.initialize()
    }

    if (!this.whisper) {
      throw new Error('STT service not initialized')
    }

    try {
      // Convert audio to PCM format
      const pcm = await this.convertToPCM(audioBuffer)

      // Transcribe using smart-whisper
      const task = await this.whisper.transcribe(pcm, {
        language: options.language || 'auto'
      })

      // Get the result
      const result = await task.result

      // smart-whisper returns an array of segments with text and timestamps
      // Format: [{ text: string, start: number, end: number }, ...]
      const text = result.map((segment: any) => segment.text).join(' ')
      const segments = result.map((segment: any) => ({
        start: segment.start || 0,
        end: segment.end || 0,
        text: segment.text || ''
      }))

      return {
        text: text.trim(),
        segments
      }
    } catch (error) {
      throw new Error(
        `Transcription failed: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`
      )
    }
  }

  /**
   * Transcribe audio from a file path
   * @param filePath - Path to audio file (must be WAV format, 16kHz, mono)
   * @param options - Transcription options
   */
  async transcribeFile(
    filePath: string,
    options: STTOptions = {}
  ): Promise<TranscriptionResult> {
    if (!this.isInitialized) {
      await this.initialize()
    }

    if (!this.whisper) {
      throw new Error('STT service not initialized')
    }

    try {
      // Read and decode WAV file
      const wavData = readFileSync(filePath)
      const { sampleRate, channelData } = decode(wavData)

      // Validate format
      if (sampleRate !== 16000) {
        throw new Error(
          `Invalid sample rate: ${sampleRate}. Expected 16000 Hz.`
        )
      }
      if (channelData.length !== 1) {
        throw new Error(
          `Invalid channel count: ${channelData.length}. Expected mono (1 channel).`
        )
      }

      // Transcribe
      const task = await this.whisper.transcribe(channelData[0], {
        language: options.language || 'auto'
      })

      const result = await task.result
      const text = result.map((segment: any) => segment.text).join(' ')
      const segments = result.map((segment: any) => ({
        start: segment.start || 0,
        end: segment.end || 0,
        text: segment.text || ''
      }))

      return {
        text: text.trim(),
        segments
      }
    } catch (error) {
      throw new Error(
        `Transcription failed: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`
      )
    }
  }

  /**
   * Dispose of the model and free memory
   */
  async dispose(): Promise<void> {
    if (this.whisper) {
      await this.whisper.free()
      this.whisper = null
    }
    this.isInitialized = false
    this.initializationPromise = null
  }
}

// Export a singleton instance
export const sttService = new STTService()
