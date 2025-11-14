import { useState, useRef, useEffect } from 'react'
import { Mic, Square, Loader2 } from 'lucide-react'
import { AudioRecorder } from '../services/audioRecorder'

export type VoiceInputState = 'idle' | 'recording' | 'loading'

interface VoiceInputButtonProps {
  onTranscriptionComplete: (text: string) => void
  disabled?: boolean
}

export function VoiceInputButton({
  onTranscriptionComplete,
  disabled = false
}: VoiceInputButtonProps) {
  const [state, setState] = useState<VoiceInputState>('idle')
  const recorderRef = useRef<AudioRecorder | null>(null)

  // Initialize recorder on mount
  useEffect(() => {
    recorderRef.current = new AudioRecorder()
    return () => {
      recorderRef.current?.dispose()
    }
  }, [])

  const handleClick = async () => {
    if (disabled) return

    const recorder = recorderRef.current
    if (!recorder) return

    if (state === 'idle') {
      // Start recording
      try {
        await recorder.startRecording()
        setState('recording')
      } catch (error) {
        console.error('Failed to start recording:', error)
        alert(
          error instanceof Error
            ? error.message
            : 'Failed to start recording. Please check microphone permissions.'
        )
      }
    } else if (state === 'recording') {
      // Stop recording and transcribe
      try {
        setState('loading')
        const result = await recorder.stopRecording()
        await recorder.dispose()

        // Send audio to main process for transcription
        const transcriptionResult = await window.electronAPI.transcribeAudio(
          result.arrayBuffer
        )

        if (transcriptionResult.success && transcriptionResult.text) {
          onTranscriptionComplete(transcriptionResult.text)
        } else {
          throw new Error(transcriptionResult.error || 'Transcription failed')
        }
      } catch (error) {
        console.error('Transcription error:', error)
        alert(
          error instanceof Error
            ? error.message
            : 'Failed to transcribe audio. Please try again.'
        )
      } finally {
        setState('idle')
      }
    }
    // If loading, do nothing (button should be disabled)
  }

  // Render appropriate icon based on state
  const renderIcon = () => {
    switch (state) {
      case 'recording':
        return <Square className="w-5 h-5" />
      case 'loading':
        return <Loader2 className="w-5 h-5 animate-spin" />
      case 'idle':
      default:
        return <Mic className="w-5 h-5" />
    }
  }

  const isButtonDisabled = disabled || state === 'loading'

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isButtonDisabled}
      className={`
        w-9 h-9 rounded-full flex items-center justify-center
        transition-all duration-200 shrink-0
        ${
          state === 'recording'
            ? 'bg-red-500 text-white hover:bg-red-600 active:scale-95'
            : state === 'loading'
            ? 'bg-toggle text-text-secondary cursor-not-allowed'
            : 'bg-bg-secondary text-text hover:bg-bg-tertiary active:scale-95'
        }
        ${isButtonDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}
      `}
      title={
        state === 'recording'
          ? 'Stop recording'
          : state === 'loading'
          ? 'Transcribing...'
          : 'Start voice input'
      }
    >
      {renderIcon()}
    </button>
  )
}
