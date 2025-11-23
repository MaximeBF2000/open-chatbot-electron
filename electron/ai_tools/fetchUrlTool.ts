import { DynamicStructuredTool } from '@langchain/core/tools'
import { z } from 'zod'
import { processWebsiteContentForLLM } from '../utils/LlmProcessWebsiteContent'

export const fetchUrlTool = new DynamicStructuredTool({
  name: 'fetch_url',
  description:
    'Fetch the content of a webpage and return it as markdown. Use this to get detailed information from a specific URL.',
  schema: z.object({
    url: z.string().describe('The URL of the webpage to fetch')
  }),
  func: async ({ url }) => {
    try {
      const response = await fetch(url)

      if (!response.ok) {
        return `Error fetching URL: ${response.status} ${response.statusText}`
      }

      const html = await response.text()

      const markdown = processWebsiteContentForLLM(html, 5000)

      return (
        markdown || 'Content extracted but could not be converted to markdown.'
      )
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      return `Error processing URL: ${errorMessage}`
    }
  }
})
