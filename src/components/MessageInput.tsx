import React, { useState, useRef, useEffect } from 'react'
import { Upload } from 'lucide-react'
import { VoiceInputButton } from './VoiceInputButton'
import { FilePreview } from './FilePreview'
import { useToast } from '../contexts/ToastContext'
import type { FileAttachment } from '../types'

interface MessageInputProps {
  onSend: (message: string, files?: FileAttachment[]) => void
  disabled?: boolean
  placeholder?: string
  isStreaming?: boolean
  onStop?: () => void
}

export function MessageInput({
  onSend,
  disabled = false,
  placeholder = 'Type your message...',
  isStreaming = false,
  onStop
}: MessageInputProps) {
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState<FileAttachment[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
    }
  }, [message])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if ((message.trim() || files.length > 0) && !disabled) {
      onSend(message.trim(), files.length > 0 ? files : undefined)
      setMessage('')
      setFiles([])
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleTranscriptionComplete = (text: string) => {
    setMessage(text)
    // Focus the textarea after setting the message
    if (textareaRef.current) {
      textareaRef.current.focus()
      // Move cursor to end
      const length = text.length
      textareaRef.current.setSelectionRange(length, length)
    }
  }

  const handleFileSelect = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return

    // Check if electronAPI is available
    if (!window.electronAPI || !window.electronAPI.processFileFromBase64) {
      toast.error(
        'File processing is not available. Please restart the application.'
      )
      console.error(
        '[MessageInput] electronAPI.processFileFromBase64 is not available'
      )
      return
    }

    console.log('[MessageInput] Processing', fileList.length, 'file(s)')

    // Process all files in parallel
    const filePromises = Array.from(fileList).map(async file => {
      const fileId = crypto.randomUUID()

      // Create file attachment first (so it shows up immediately)
      // Use empty string for processedContent to indicate processing, not undefined
      let fileAttachment: FileAttachment = {
        id: fileId,
        name: file.name,
        type: file.type,
        size: file.size,
        data: '',
        processedContent: '', // Empty string means processing
        thumbnail: undefined
      }

      try {
        // Read file as base64
        const arrayBuffer = await file.arrayBuffer()
        // Convert ArrayBuffer to base64
        const bytes = new Uint8Array(arrayBuffer)
        let binary = ''
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i])
        }
        const base64 = btoa(binary)
        const dataUrl = `data:${file.type};base64,${base64}`

        // Update file attachment with data URL
        fileAttachment.data = dataUrl

        // Add file immediately to show it's being processed
        setFiles(prev => [...prev, fileAttachment])

        console.log(
          '[MessageInput] Processing file:',
          file.name,
          file.type,
          file.size
        )

        // Process file via IPC
        let result
        try {
          result = await window.electronAPI.processFileFromBase64(
            dataUrl,
            file.name,
            file.type
          )
        } catch (error) {
          console.error('[MessageInput] IPC error processing file:', error)
          toast.error(
            `Failed to process ${file.name}: ${
              error instanceof Error ? error.message : 'Unknown error'
            }`
          )
          // Update file with error state
          setFiles(prev =>
            prev.map(f =>
              f.id === fileId
                ? {
                    ...f,
                    processedContent: `[Error processing file: ${file.name}]`
                  }
                : f
            )
          )
          return null
        }

        if (result.success) {
          // Update file with processed content
          fileAttachment.processedContent = result.content
          fileAttachment.thumbnail = result.thumbnail

          // If it's an image, try to extract text via OCR
          if (file.type.startsWith('image/')) {
            try {
              console.log('[MessageInput] Starting OCR for image:', file.name)
              const ocrResult = await window.electronAPI.extractImageText(
                dataUrl,
                file.name
              )
              if (ocrResult.success && ocrResult.text) {
                fileAttachment.processedContent = `[Image: ${file.name}]\n\n${ocrResult.text}`
                console.log(
                  '[MessageInput] OCR completed successfully for:',
                  file.name
                )
              } else if (
                ocrResult.error &&
                ocrResult.error.includes('unavailable')
              ) {
                // Show toast alert if OCR model is unavailable
                toast.alert('OCR model unavailable, skipping image parsing')
                // Keep the placeholder content
                fileAttachment.processedContent =
                  result.content ||
                  `[Image: ${file.name}]\n\n(OCR model unavailable)`
              } else {
                const errorMsg =
                  ocrResult.error || 'Unknown error - check console for details'
                console.error('[MessageInput] OCR failed:', {
                  filename: file.name,
                  error: ocrResult.error,
                  fullResult: ocrResult
                })
                toast.error(`OCR failed for ${file.name}: ${errorMsg}`)
                // Keep the placeholder content
                fileAttachment.processedContent =
                  result.content ||
                  `[Image: ${file.name}]\n\n(OCR processing failed: ${errorMsg})`
              }
            } catch (error) {
              console.error('[MessageInput] OCR error:', error)
              // Check if it's an availability issue
              try {
                const availability =
                  await window.electronAPI.checkOCRAvailability()
                if (!availability.available) {
                  toast.alert('OCR model unavailable, skipping image parsing')
                } else {
                  toast.error(
                    `OCR error for ${file.name}: ${
                      error instanceof Error ? error.message : 'Unknown error'
                    }`
                  )
                }
              } catch {
                toast.error(
                  `OCR error for ${file.name}: ${
                    error instanceof Error ? error.message : 'Unknown error'
                  }`
                )
              }
              // Keep the placeholder content
              fileAttachment.processedContent =
                result.content ||
                `[Image: ${file.name}]\n\n(OCR processing error)`
            }
          }

          // Update file with final processed content
          setFiles(prev =>
            prev.map(f => (f.id === fileId ? fileAttachment : f))
          )
          console.log('[MessageInput] File processed successfully:', file.name)
        } else {
          console.error('[MessageInput] File processing failed:', result.error)
          toast.error(
            `Failed to process ${file.name}: ${result.error || 'Unknown error'}`
          )
          // Update file with error state
          setFiles(prev =>
            prev.map(f =>
              f.id === fileId
                ? {
                    ...f,
                    processedContent: `[Error: ${
                      result.error || 'Processing failed'
                    }]`
                  }
                : f
            )
          )
        }
      } catch (error) {
        console.error('[MessageInput] Error processing file:', error)
        toast.error(
          `Error processing ${file.name}: ${
            error instanceof Error ? error.message : 'Unknown error'
          }`
        )
        // Update file with error state
        setFiles(prev =>
          prev.map(f =>
            f.id === fileId
              ? {
                  ...f,
                  processedContent: `[Error: ${
                    error instanceof Error ? error.message : 'Processing failed'
                  }]`
                }
              : f
          )
        )
      }

      return fileAttachment
    })

    // Wait for all files to be processed (but they're already added to state)
    await Promise.all(filePromises)
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(e.target.files)
    // Reset input so same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleRemoveFile = (fileId: string) => {
    setFiles(prev => prev.filter(f => f.id !== fileId))
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const droppedFiles = e.dataTransfer.files
    if (droppedFiles.length > 0) {
      handleFileSelect(droppedFiles)
    }
  }

  return (
    <div className="px-6 py-4 bg-bg border-t border-border">
      <div
        className="max-w-[900px] mx-auto"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* File previews */}
        {files.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {files.map(file => (
              <FilePreview
                key={file.id}
                file={file}
                onRemove={handleRemoveFile}
              />
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex gap-3 items-start">
          {/* Upload button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            className="w-11 h-11 border-none bg-toggle text-text-secondary rounded-[22px] cursor-pointer flex items-center justify-center transition-all duration-200 shrink-0 hover:bg-toggle-hover hover:scale-105 active:scale-95 disabled:bg-bg-secondary disabled:cursor-not-allowed disabled:transform-none"
            title="Upload file"
          >
            <Upload size={20} className="text-current" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileInputChange}
            className="hidden"
            accept="image/*,text/*,.pdf,.csv,.json"
          />

          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={message}
              onChange={e => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={disabled}
              className={`w-full min-h-[44px] max-h-[200px] px-4 py-3 pr-12 border rounded-[20px] text-[15px] resize-none outline-none transition-all duration-200 leading-normal bg-bg text-text focus:shadow-[0_0_0_3px_rgba(0,122,255,0.1)] dark:focus:shadow-[0_0_0_3px_rgba(10,132,255,0.2)] disabled:bg-bg-secondary disabled:cursor-not-allowed ${
                isDragging
                  ? 'border-primary border-2 border-dashed'
                  : 'border-border focus:border-primary'
              }`}
              rows={1}
            />
            {/* Voice input button positioned at top-right of textarea, stays on first line */}
            <div className="absolute top-3 right-3">
              <VoiceInputButton
                onTranscriptionComplete={handleTranscriptionComplete}
                disabled={disabled}
              />
            </div>
          </div>
          {isStreaming && onStop ? (
            <button
              type="button"
              onClick={onStop}
              className="w-11 h-11 border-none bg-toggle text-text-secondary rounded-[22px] cursor-pointer flex items-center justify-center transition-all duration-200 shrink-0 hover:bg-toggle-hover hover:scale-105 active:scale-95"
              title="Stop generation"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect
                  x="4"
                  y="4"
                  width="12"
                  height="12"
                  rx="2"
                  fill="currentColor"
                />
              </svg>
            </button>
          ) : (
            <button
              type="submit"
              disabled={(!message.trim() && files.length === 0) || disabled}
              className="w-11 h-11 border-none bg-primary text-white rounded-[22px] cursor-pointer flex items-center justify-center transition-all duration-200 shrink-0 hover:bg-primary-hover hover:scale-105 active:scale-95 disabled:bg-toggle disabled:cursor-not-allowed disabled:transform-none"
              title="Send message (Enter)"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M18 2L9 11M18 2L12 18L9 11M18 2L2 8L9 11"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}
        </form>
      </div>
    </div>
  )
}
