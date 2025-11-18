import { ChatOllama } from '@langchain/ollama'
import {
  HumanMessage,
  AIMessage,
  SystemMessage
} from '@langchain/core/messages'
import { createAgent } from 'langchain'
import { DynamicStructuredTool } from '@langchain/core/tools'
import { z } from 'zod'

/**
 * AI Service - LangChain 1.0 Integration with Ollama
 * Running in Electron main process for full Node.js access
 */

const OLLAMA_BASE_URL = 'http://127.0.0.1:11434'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  editedAt?: string
}

/**
 * Web Search Tool
 */
function createWebSearchTool() {
  return new DynamicStructuredTool({
    name: 'web_search',
    description:
      'Search the web for current information. Use this when you need to find recent information, facts, or data that might not be in your training data.',
    schema: z.object({
      query: z.string().describe('The search query to look up on the web')
    }),
    func: async ({ query }) => {
      try {
        const searchUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(
          query
        )}&format=json&no_html=1&skip_disambig=1`
        const response = await fetch(searchUrl)
        const data = await response.json()

        if (data.AbstractText) {
          return `Search results for "${query}": ${data.AbstractText}`
        } else if (data.RelatedTopics && data.RelatedTopics.length > 0) {
          const topics = data.RelatedTopics.slice(0, 3)
            .map((topic: any) => topic.Text || topic.FirstURL)
            .join('\n')
          return `Search results for "${query}":\n${topics}`
        } else {
          return `No results found for "${query}". The search may not have returned useful information.`
        }
      } catch (error) {
        return `Error performing web search for "${query}". Please try rephrasing your question.`
      }
    }
  })
}

/**
 * Convert application messages to LangChain messages
 */
function convertMessagesToLangChain(
  messages: Message[]
): (HumanMessage | AIMessage | SystemMessage)[] {
  return messages.map(msg => {
    if (msg.role === 'user') {
      return new HumanMessage(msg.content)
    } else {
      return new AIMessage(msg.content)
    }
  })
}

/**
 * Create a LangChain agent with tools
 */
function createLangChainAgent(model: string, customInstructions?: string) {
  const llm = new ChatOllama({
    baseUrl: OLLAMA_BASE_URL,
    model: model,
    temperature: 0.7
  })

  const webSearchTool = createWebSearchTool()

  // Build system prompt with custom instructions
  let systemPrompt =
    'You are a helpful AI assistant. Use tools when needed to provide accurate and up-to-date information.'
  if (customInstructions && customInstructions.trim()) {
    systemPrompt = `${systemPrompt}\n\n<custom_instructions>\n${customInstructions.trim()}\n</custom_instructions>`
  }

  const agent = createAgent({
    model: llm,
    tools: [webSearchTool],
    systemPrompt
  })

  return agent
}

/**
 * Generate an AI response using LangChain with Ollama
 */
export async function generateAIResponse(
  userMessage: string,
  conversationHistory: Message[],
  model: string = 'llama2',
  customInstructions?: string
): Promise<string> {
  try {
    const langchainMessages = convertMessagesToLangChain(conversationHistory)
    const agent = createLangChainAgent(model, customInstructions)

    const allMessages = [...langchainMessages, new HumanMessage(userMessage)]

    const result = await agent.invoke({
      messages: allMessages
    })

    const lastMessage = result.messages[result.messages.length - 1]
    if (lastMessage instanceof AIMessage) {
      return lastMessage.content as string
    }

    const responseText = result.messages
      .filter(msg => msg instanceof AIMessage)
      .map(msg => (msg as AIMessage).content)
      .join('\n')

    return responseText || 'No response generated'
  } catch (error) {
    if (error instanceof Error) {
      if (
        error.message.includes('fetch') ||
        error.message.includes('ECONNREFUSED') ||
        error.message.includes('Failed to fetch')
      ) {
        throw new Error(
          'Cannot connect to Ollama. Please make sure Ollama is running on http://127.0.0.1:11434'
        )
      }
      throw error
    }

    throw new Error('Failed to generate AI response')
  }
}

/**
 * Generate AI response with streaming
 */
export async function* generateAIResponseStream(
  userMessage: string,
  conversationHistory: Message[],
  model: string = 'llama2',
  customInstructions?: string,
  abortSignal?: AbortSignal
): AsyncGenerator<string, void, unknown> {
  try {
    console.log({ conversationHistory })
    const langchainMessages = convertMessagesToLangChain(conversationHistory)

    const llm = new ChatOllama({
      baseUrl: OLLAMA_BASE_URL,
      model: model,
      temperature: 0.7
    })

    // Build system message with custom instructions
    let systemPrompt = 'You are a helpful AI assistant.'
    if (customInstructions && customInstructions.trim()) {
      systemPrompt = `${systemPrompt}\n\nCustom Instructions:\n${customInstructions.trim()}`
    }
    const systemMessage = new SystemMessage(systemPrompt)

    const allMessages = [
      systemMessage,
      ...langchainMessages,
      new HumanMessage(userMessage)
    ]

    const stream = await llm.stream(allMessages)

    for await (const chunk of stream) {
      // Check if stream was cancelled
      if (abortSignal?.aborted) {
        return
      }

      const content = chunk.content as string
      if (content) {
        yield content
      }
    }
  } catch (error) {
    // Don't throw error if stream was cancelled
    if (abortSignal?.aborted) {
      return
    }

    if (error instanceof Error) {
      if (
        error.message.includes('fetch') ||
        error.message.includes('ECONNREFUSED') ||
        error.message.includes('Failed to fetch')
      ) {
        throw new Error(
          'Cannot connect to Ollama. Please make sure Ollama is running on http://127.0.0.1:11434'
        )
      }
      throw error
    }

    throw new Error('Failed to generate AI response')
  }
}
