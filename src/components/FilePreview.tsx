import React from 'react'
import { X, FileText, Image as ImageIcon, File } from 'lucide-react'
import type { FileAttachment } from '../types'

interface FilePreviewProps {
  file: FileAttachment
  onRemove: (fileId: string) => void
}

/**
 * Get file icon based on file type
 */
function getFileIcon(type: string, name: string): React.ReactNode {
  if (type.startsWith('image/')) {
    return <ImageIcon size={20} className="text-text-secondary" />
  }
  if (type === 'application/json') {
    return <FileText size={20} className="text-text-secondary" />
  }
  if (type === 'text/csv' || name.endsWith('.csv')) {
    return <FileText size={20} className="text-text-secondary" />
  }
  if (type === 'application/pdf' || name.endsWith('.pdf')) {
    return <FileText size={20} className="text-text-secondary" />
  }
  if (type.startsWith('text/') || name.endsWith('.txt') || name.endsWith('.md')) {
    return <FileText size={20} className="text-text-secondary" />
  }
  return <File size={20} className="text-text-secondary" />
}

/**
 * Format file size
 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function FilePreview({ file, onRemove }: FilePreviewProps) {
  const isImage = file.type.startsWith('image/')
  // Empty string means processing, undefined means not started, string with content means done
  const isProcessing = file.processedContent === '' || file.processedContent === undefined
  const hasError = file.processedContent?.startsWith('[Error')

  return (
    <div className="relative group flex items-center gap-2 px-3 py-2 bg-bg-secondary rounded-lg border border-border hover:border-primary transition-colors">
      {/* Image preview or file icon */}
      {isImage && file.thumbnail ? (
        <div className="w-10 h-10 rounded overflow-hidden flex-shrink-0 border border-border relative">
          <img
            src={file.thumbnail}
            alt={file.name}
            className="w-full h-full object-cover"
          />
          {isProcessing && (
            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>
      ) : (
        <div className="w-10 h-10 rounded flex items-center justify-center bg-bg flex-shrink-0 border border-border relative">
          {isProcessing ? (
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          ) : (
            getFileIcon(file.type, file.name)
          )}
        </div>
      )}

      {/* File info */}
      <div className="flex-1 min-w-0">
        <div className={`text-sm font-medium truncate ${hasError ? 'text-red-500' : 'text-text'}`}>
          {file.name}
        </div>
        <div className="text-xs text-text-secondary">
          {formatFileSize(file.size)}
          {isProcessing && ' • Processing...'}
          {hasError && ' • Error'}
        </div>
      </div>

      {/* Remove button */}
      <button
        onClick={() => onRemove(file.id)}
        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-hover flex-shrink-0"
        title="Remove file"
        aria-label="Remove file"
      >
        <X size={16} className="text-text-secondary" />
      </button>
    </div>
  )
}

