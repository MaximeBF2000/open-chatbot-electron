/**
 * Audio Recorder Service
 *
 * A reusable module for recording audio from the user's microphone.
 * Designed to be modular and extensible for future features like VAD and streaming.
 */

export interface AudioRecorderOptions {
  sampleRate?: number
  channels?: number
  mimeType?: string
}

export interface RecordingResult {
  blob: Blob
  arrayBuffer: ArrayBuffer
  duration: number
}

export class AudioRecorder {
  private mediaRecorder: MediaRecorder | null = null
  private audioChunks: Blob[] = []
  private stream: MediaStream | null = null
  private startTime: number = 0
  private options: Required<AudioRecorderOptions>

  constructor(options: AudioRecorderOptions = {}) {
    this.options = {
      sampleRate: options.sampleRate ?? 16000, // Whisper works best with 16kHz
      channels: options.channels ?? 1, // Mono
      mimeType: options.mimeType ?? 'audio/webm;codecs=opus'
    }
  }

  /**
   * Request microphone permission and initialize the recorder
   */
  async initialize(): Promise<void> {
    try {
      // Request microphone access
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.options.sampleRate,
          channelCount: this.options.channels,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      })

      // Check if the mime type is supported
      let mimeType = this.options.mimeType
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        // Fallback to default supported type
        mimeType = 'audio/webm'
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'audio/mp4'
        }
      }

      this.mediaRecorder = new MediaRecorder(this.stream, {
        mimeType
      })

      this.audioChunks = []
    } catch (error) {
      throw new Error(
        `Failed to initialize audio recorder: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`
      )
    }
  }

  /**
   * Start recording audio
   */
  async startRecording(): Promise<void> {
    if (!this.mediaRecorder) {
      await this.initialize()
    }

    if (!this.mediaRecorder) {
      throw new Error('Audio recorder not initialized')
    }

    if (this.mediaRecorder.state === 'recording') {
      return // Already recording
    }

    this.audioChunks = []
    this.startTime = Date.now()

    this.mediaRecorder.ondataavailable = event => {
      if (event.data.size > 0) {
        this.audioChunks.push(event.data)
      }
    }

    this.mediaRecorder.start()
  }

  /**
   * Stop recording and return the recorded audio
   */
  async stopRecording(): Promise<RecordingResult> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('Audio recorder not initialized'))
        return
      }

      if (this.mediaRecorder.state === 'inactive') {
        reject(new Error('Not currently recording'))
        return
      }

      const duration = Date.now() - this.startTime

      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.audioChunks, {
          type: this.mediaRecorder?.mimeType || 'audio/webm'
        })

        blob
          .arrayBuffer()
          .then(arrayBuffer => {
            resolve({
              blob,
              arrayBuffer,
              duration
            })
          })
          .catch(reject)
      }

      this.mediaRecorder.stop()
    })
  }

  /**
   * Check if currently recording
   */
  isRecording(): boolean {
    return this.mediaRecorder?.state === 'recording'
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop()
    }

    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop())
      this.stream = null
    }

    this.mediaRecorder = null
    this.audioChunks = []
  }
}
