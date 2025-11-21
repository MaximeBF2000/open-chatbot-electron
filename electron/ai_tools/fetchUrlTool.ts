import { DynamicStructuredTool } from '@langchain/core/tools'
import { z } from 'zod'
import * as cheerio from 'cheerio'
import TurndownService from 'turndown'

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
      console.log({ response })
      if (!response.ok) {
        return `Error fetching URL: ${response.status} ${response.statusText}`
      }

      const html = await response.text()
      const $ = cheerio.load(html)
      $('script').remove()
      $('style').remove()
      $('img').remove()
      $('iframe').remove()
      $('video').remove()
      $('audio').remove()
      $('object').remove()
      $('embed').remove()

      // const title = $('title').text()
      let body = $('body').html() || ''

      // remove all html comments
      body = body.replace(/<!--[\s\S]*?-->/g, '')

      body = $('body').text()

      const turndownService = new TurndownService()
      const markdown = turndownService.turndown(body)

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
