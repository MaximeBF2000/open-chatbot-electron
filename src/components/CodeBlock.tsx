import { useState } from 'react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import {
  oneDark,
  oneLight
} from 'react-syntax-highlighter/dist/esm/styles/prism'
import { Copy, Check } from 'lucide-react'

interface CodeBlockProps {
  /** The code content to display */
  code: string
  /** The programming language (optional, for syntax highlighting) */
  language?: string
  /** Whether dark mode is active */
  isDark?: boolean
}

/**
 * CodeBlock Component
 *
 * Displays code with syntax highlighting and a copy-to-clipboard button.
 * This component is modular and can be extended for future features like:
 * - Line numbers
 * - Code execution
 * - Multiple language tabs
 * - Code folding
 */
export function CodeBlock({
  code,
  language = 'text',
  isDark = false
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      // Reset the copied state after 2 seconds
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy code:', err)
    }
  }

  // Use a theme based on dark mode
  const theme = isDark ? oneDark : oneLight

  // Create a custom style that overrides the "selected" appearance in dark mode
  const customStyle = {
    margin: 0,
    padding: '1rem',
    background: 'transparent',
    fontSize: '13px',
    lineHeight: '1.5',
    fontFamily:
      'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace'
  }

  return (
    <div
      className={`relative group my-4 rounded-lg overflow-hidden border border-border/50 bg-bg-secondary/30 ${
        isDark ? 'code-block-dark' : ''
      }`}
    >
      {/* Header with language label and copy button */}
      <div className="flex items-center justify-between px-4 py-2 bg-bg-secondary/50 border-b border-border/50">
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">
          {language || 'text'}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2 py-1 text-xs text-text-secondary hover:text-text transition-colors duration-150 rounded-md hover:bg-hover"
          title={copied ? 'Copied!' : 'Copy to clipboard'}
          aria-label={copied ? 'Copied!' : 'Copy to clipboard'}
        >
          {copied ? (
            <>
              <Check size={14} />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy size={14} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code content with syntax highlighting */}
      <div className="overflow-x-auto">
        <SyntaxHighlighter
          language={language}
          style={theme}
          customStyle={customStyle}
          PreTag="div"
          showLineNumbers={false}
        >
          {code}
        </SyntaxHighlighter>
      </div>
    </div>
  )
}
