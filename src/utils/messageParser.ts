/**
 * Message Parser Utilities
 *
 * Modular utilities for parsing and processing message content.
 * This structure allows for easy extension with future features like:
 * - Tool calling detection
 * - Code block extraction
 * - Custom UI components
 * - Canvas/rich media detection
 */

export interface ParsedMessage {
  /** The main content with thoughts removed */
  mainContent: string
  /** Array of extracted thoughts */
  thoughts: string[]
  /** Whether this message contains thoughts */
  hasThoughts: boolean
}

/**
 * Parse message content to extract thoughts from thinking models.
 * Thoughts are tokens between <think> and </think> tags.
 *
 * @param content - The raw message content
 * @returns Parsed message with separated main content and thoughts
 */
export function parseMessageContent(content: string): ParsedMessage {
  const thoughtPattern = /<think>(.*?)<\/think>/gs
  const thoughts: string[] = []
  let mainContent = content

  // Extract all thoughts
  let match
  while ((match = thoughtPattern.exec(content)) !== null) {
    if (match[1]) {
      thoughts.push(match[1].trim())
    }
    // Remove the thought tags from main content
    mainContent = mainContent.replace(match[0], '')
  }

  // Clean up extra whitespace from main content
  mainContent = mainContent.trim()

  return {
    mainContent,
    thoughts,
    hasThoughts: thoughts.length > 0
  }
}

/**
 * Check if a message contains thoughts (for quick checks without full parsing)
 *
 * @param content - The message content to check
 * @returns True if the message contains thought tags
 */
export function hasThoughts(content: string): boolean {
  return /<think>.*?<\/think>/gs.test(content)
}
