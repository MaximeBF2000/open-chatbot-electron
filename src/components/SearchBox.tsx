import { useEffect, useRef } from 'react'
import { Search, ChevronUp, ChevronDown, X } from 'lucide-react'

interface SearchBoxProps {
  isOpen: boolean
  onClose: () => void
  onSearch: (query: string) => void
  onNavigate: (direction: 'next' | 'prev') => void
  currentMatch: number
  totalMatches: number
  searchQuery: string
}

export function SearchBox({
  isOpen,
  onClose,
  onSearch,
  onNavigate,
  currentMatch,
  totalMatches,
  searchQuery
}: SearchBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  // Focus input when search box opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isOpen])

  // Handle keyboard shortcuts
  useEffect(() => {
    if (!isOpen) return

    // Add event listener to document to catch all keyboard events
    const handleDocumentKeyDown = (e: globalThis.KeyboardEvent) => {
      // Only handle if search box is open and not typing in input
      if (!isOpen) return

      if (e.key === 'Escape') {
        onClose()
      } else if (
        e.key === 'Enter' &&
        document.activeElement === inputRef.current
      ) {
        e.preventDefault()
        if (e.shiftKey) {
          onNavigate('prev')
        } else {
          onNavigate('next')
        }
      } else if (
        e.key === 'ArrowUp' &&
        document.activeElement === inputRef.current
      ) {
        e.preventDefault()
        onNavigate('prev')
      } else if (
        e.key === 'ArrowDown' &&
        document.activeElement === inputRef.current
      ) {
        e.preventDefault()
        onNavigate('next')
      }
    }

    document.addEventListener('keydown', handleDocumentKeyDown)
    return () => {
      document.removeEventListener('keydown', handleDocumentKeyDown)
    }
  }, [isOpen, onClose, onNavigate])

  if (!isOpen) return null

  return (
    <div className="fixed top-0 left-0 right-0 z-50 flex justify-center pt-3 pointer-events-none">
      <div className="bg-bg border border-border rounded-lg shadow-lg px-4 py-2 flex items-center gap-3 min-w-[400px] max-w-[600px] pointer-events-auto">
        <Search size={18} className="text-text-secondary shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={e => onSearch(e.target.value)}
          placeholder="Search in conversation..."
          className="flex-1 bg-transparent border-none outline-none text-text text-[14px] placeholder:text-text-secondary"
          autoFocus
        />
        {searchQuery && (
          <>
            <div className="flex items-center gap-1 text-text-secondary text-[13px] min-w-[60px] justify-end">
              <span>
                {totalMatches > 0 ? `${currentMatch}/${totalMatches}` : '0/0'}
              </span>
            </div>
            <button
              onClick={() => onNavigate('prev')}
              className="p-1.5 rounded hover:bg-hover transition-colors shrink-0"
              title="Previous (Shift+Enter or ↑)"
              aria-label="Previous match"
            >
              <ChevronUp size={16} className="text-text-secondary" />
            </button>
            <button
              onClick={() => onNavigate('next')}
              className="p-1.5 rounded hover:bg-hover transition-colors shrink-0"
              title="Next (Enter or ↓)"
              aria-label="Next match"
            >
              <ChevronDown size={16} className="text-text-secondary" />
            </button>
          </>
        )}
        <button
          onClick={onClose}
          className="p-1.5 rounded hover:bg-hover transition-colors shrink-0"
          title="Close (Esc)"
          aria-label="Close search"
        >
          <X size={16} className="text-text-secondary" />
        </button>
      </div>
    </div>
  )
}
