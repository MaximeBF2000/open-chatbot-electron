import { DynamicStructuredTool } from '@langchain/core/tools'
import { z } from 'zod'
import { processWebsiteContentForLLM } from '../utils/LlmProcessWebsiteContent'

/**
 * SearXNG API Configuration
 * Default URL for the local SearXNG instance
 */
const SEARXNG_BASE_URL = process.env.SEARXNG_URL || 'http://localhost:8888'

/**
 * Interface for SearXNG search result
 */
interface SearXNGResult {
  title: string
  url: string
  content?: string
  engine?: string
  parsed_url?: string[]
}

/**
 * Interface for SearXNG API response
 */
interface SearXNGResponse {
  query: string
  number_of_results: number
  results: SearXNGResult[]
  answers?: string[]
  infoboxes?: any[]
  suggestions?: string[]
}

/**
 * Search the web using SearXNG
 * @param query - The search query
 * @returns Formatted search results as a string, or "No results" if unavailable
 */
async function searchSearXNG(query: string): Promise<string> {
  try {
    // Construct the SearXNG API URL
    const searchUrl = new URL('/search', SEARXNG_BASE_URL)
    searchUrl.searchParams.set('q', query)
    searchUrl.searchParams.set('format', 'json')
    searchUrl.searchParams.set('engines', 'google,duckduckgo,bing,startpage')

    console.log(`[websearchTool] Searching SearXNG: ${searchUrl.toString()}`)

    // Make the HTTP request with a timeout
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000) // 10 second timeout

    try {
      const response = await fetch(searchUrl.toString(), {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Open-Chatbot-UI/1.0'
        },
        signal: controller.signal
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        throw new Error(
          `SearXNG returned status ${response.status}: ${response.statusText}`
        )
      }

      const data: SearXNGResponse = await response.json()

      // Format the results
      if (!data.results || data.results.length === 0) {
        return `No search results found for "${query}".`
      }

      // Format results into a readable string
      let formattedResults = `Top Search results for "${query}":\n\n`

      // Add answers if available (these are direct answers from SearXNG)
      if (data.answers && data.answers.length > 0) {
        formattedResults += `Direct Answer: ${data.answers.join(' ')}\n\n`
      }

      // Add top results (limit to top N for brevity)
      const numberOfResults = 3
      const topResults = data.results.slice(0, numberOfResults)
      let index = 0
      for (const result of topResults) {
        formattedResults += `${index + 1}. ${result.title}\n`
        formattedResults += `   URL: ${result.url}\n`
        if (result.content) {
          // Truncate content if too long
          const truncateAt = 300
          const content =
            result.content.length > truncateAt
              ? result.content.substring(0, truncateAt) + '...'
              : result.content
          formattedResults += `   Description: ${content}\n`
          const urlContent = await fetchUrlContent(result.url)
          formattedResults += `   URL Content:\n${urlContent}\n\n\n`
        }
        index++
      }

      // Add summary if there are more results
      // if (data.number_of_results > topResults.length) {
      //   formattedResults += `... and ${
      //     data.number_of_results - topResults.length
      //   } more results.\n`
      // }

      console.log(
        `[websearchTool] Successfully retrieved ${data.results.length} results`
      )
      return formattedResults
    } catch (fetchError) {
      clearTimeout(timeoutId)
      throw fetchError
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)

    // On any error, just return "No results" - don't expose internal errors to the AI
    console.error(`[websearchTool] Search error: ${errorMessage}`)
    return 'No results'
  }
}

async function fetchUrlContent(url: string): Promise<string> {
  try {
    const response = await fetch(url)
    console.log({ response })
    if (!response.ok) {
      return `Error fetching URL: ${response.status} ${response.statusText}`
    }

    const html = await response.text()
    const markdown = processWebsiteContentForLLM(html, 2000)

    return (
      markdown || 'Content extracted but could not be converted to markdown.'
    )
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    return `Error processing URL: ${errorMessage}`
  }
}

export const websearchTool = new DynamicStructuredTool({
  name: 'web_search',
  description:
    'Search the web for current information. Use this when you need to find recent information, facts, or data that might not be in your training data.',
  schema: z.object({
    query: z.string().describe('The search query to look up on the web')
  }),
  func: async ({ query }) => {
    return await searchSearXNG(query)
  }
})
