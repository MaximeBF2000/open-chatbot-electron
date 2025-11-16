import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import ReactMarkdown from 'react-markdown'

interface ThoughtProps {
  thought: string
  isStreaming?: boolean
}

/**
 * Thoughtn Component
 *
 * Displays thinking model thoughts with a show/hide toggle.
 * Styled with grayish color and smaller font to distinguish from main output.
 *
 * This component is designed to be modular and can be extended for future features.
 */
export function Thought({ thought, isStreaming = false }: ThoughtProps) {
  const [isExpanded, setIsExpanded] = useState(true) // Default is show

  // Show component if we have thoughts or are streaming (even if thought is empty)
  if (!thought && !isStreaming) return null

  return (
    <div className="mt-3 mb-8 border-t border-border/50 pt-3">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 text-xs text-text-secondary hover:text-text transition-colors duration-150 mb-2 group"
        aria-label={isExpanded ? 'Hide thoughts' : 'Show thoughts'}
        aria-expanded={isExpanded}
      >
        {isExpanded ? (
          <ChevronUp
            size={14}
            className="text-text-secondary group-hover:text-text transition-colors"
          />
        ) : (
          <ChevronDown
            size={14}
            className="text-text-secondary group-hover:text-text transition-colors"
          />
        )}
        <span className="font-medium">Thoughts</span>
      </button>

      {isExpanded && (
        <div className="space-y-2">
          {!!thought && (
            <div className="text-[13px] leading-relaxed text-text-secondary/80 rounded-lg px-3 py-2.5 border border-border/30">
              <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:mt-2 prose-headings:mb-1 prose-p:my-1.5 prose-p:first:mt-0 prose-p:last:mb-0 prose-code:text-text-secondary prose-code:text-[12px] prose-pre:text-text-secondary prose-pre:text-[12px] prose-a:text-primary/70 prose-blockquote:text-text-secondary prose-blockquote:border-l-border/50 prose-th:text-text-secondary prose-td:text-text-secondary prose-strong:text-text-secondary">
                <ReactMarkdown>{thought}</ReactMarkdown>
              </div>
            </div>
          )}
          {/* Show streaming indicator if we're currently streaming thoughts */}
          {isStreaming && (
            <div className="flex gap-1 mt-2 items-center">
              <span
                className="w-1.5 h-1.5 rounded-full bg-text-secondary"
                style={{
                  animationDelay: '0s',
                  animation: 'pulse 1.4s ease-in-out infinite'
                }}
              ></span>
              <span
                className="w-1.5 h-1.5 rounded-full bg-text-secondary"
                style={{
                  animationDelay: '0.2s',
                  animation: 'pulse 1.4s ease-in-out infinite'
                }}
              ></span>
              <span
                className="w-1.5 h-1.5 rounded-full bg-text-secondary"
                style={{
                  animationDelay: '0.4s',
                  animation: 'pulse 1.4s ease-in-out infinite'
                }}
              ></span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
