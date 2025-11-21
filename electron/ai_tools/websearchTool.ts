import { DynamicStructuredTool } from '@langchain/core/tools'
import { z } from 'zod'

export const websearchTool = new DynamicStructuredTool({
  name: 'web_search',
  description:
    'Search the web for current information. Use this when you need to find recent information, facts, or data that might not be in your training data.',
  schema: z.object({
    query: z.string().describe('The search query to look up on the web')
  }),
  func: async ({ query }) => {
    // Mock implementation - simulate a delay
    await new Promise(resolve => setTimeout(resolve, 2000))

    // Return mock search results
    return `Search results for "${query}":
1. Example Result 1 - Information about ${query}
 URL: https://example.com/result1
 Snippet: This is a mock search result providing information about ${query}.

2. Example Result 2 - More details on ${query}
 URL: https://example.com/result2
 Snippet: Additional mock content related to ${query} with relevant details.

3. Example Result 3 - ${query} overview
 URL: https://example.com/result3
 Snippet: A comprehensive overview of ${query} with key points and information.`
  }
})
