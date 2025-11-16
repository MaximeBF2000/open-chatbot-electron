import React from 'react'

/**
 * Highlights search matches in text by wrapping them in span elements
 * @param text - The text to highlight
 * @param searchQuery - The search query (case-insensitive)
 * @param activeMatchIndex - The index of the active match to highlight differently
 * @param matchStartIndex - The starting index of matches in this text block (for global indexing)
 * @returns Array of React elements with highlighted matches
 */
export function highlightText(
  text: string,
  searchQuery: string,
  activeMatchIndex: number | null,
  matchStartIndex: number = 0
): (React.ReactNode | string)[] {
  if (!searchQuery.trim()) {
    return [text]
  }

  const parts: (React.ReactNode | string)[] = []
  const regex = new RegExp(`(${escapeRegex(searchQuery)})`, 'gi')
  let lastIndex = 0
  let matchCount = matchStartIndex

  let match
  while ((match = regex.exec(text)) !== null) {
    // Add text before the match
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index))
    }

    // Add the highlighted match
    const isActive = activeMatchIndex !== null && matchCount === activeMatchIndex
    const matchText = match[0]
    parts.push(
      <mark
        key={`match-${matchCount}`}
        className={`search-match ${isActive ? 'search-match-active' : ''}`}
        data-match-index={matchCount}
      >
        {matchText}
      </mark>
    )

    matchCount++
    lastIndex = regex.lastIndex

    // Prevent infinite loops
    if (match.index === regex.lastIndex) {
      regex.lastIndex++
    }
  }

  // Add remaining text
  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex))
  }

  return parts.length > 0 ? parts : [text]
}

/**
 * Escapes special regex characters in a string
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Counts the number of matches in text
 */
export function countMatches(text: string, searchQuery: string): number {
  if (!searchQuery.trim()) {
    return 0
  }

  const regex = new RegExp(escapeRegex(searchQuery), 'gi')
  const matches = text.match(regex)
  return matches ? matches.length : 0
}

