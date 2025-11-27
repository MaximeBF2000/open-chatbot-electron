import { randomUUID } from 'crypto'
import { ChatOllama } from '@langchain/ollama'
import {
  HumanMessage,
  AIMessage,
  SystemMessage
} from '@langchain/core/messages'
import { createAgent, toolCallLimitMiddleware } from 'langchain'
import { fetchUrlTool } from './ai_tools/fetchUrlTool'
import { websearchTool } from './ai_tools/websearchTool'
import { loadMCPTools } from './services/mcpService'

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
 * Tool call event types for streaming
 */
export interface ToolCallEvent {
  type: 'tool_call_start' | 'tool_call_end' | 'tool_call_error'
  toolName: string
  toolCallId: string
  args?: Record<string, any>
  result?: string
  error?: string
}

/**
 * Streaming event type
 */
export type StreamingEvent =
  | { type: 'content'; chunk: string }
  | { type: 'tool_call'; event: ToolCallEvent }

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
 * Web search tool is only included if SearXNG is available and webToolsEnabled is true
 * MCP tools are included if MCP is enabled and configured
 */
async function createLangChainAgent(
  model: string,
  customInstructions?: string,
  webToolsEnabled: boolean = true,
  mcpConfig: Record<string, any> | null = null
) {
  const llm = new ChatOllama({
    baseUrl: OLLAMA_BASE_URL,
    model: model,
    temperature: 0.7
  })

  // Build system prompt with custom instructions
  let systemPrompt = `You are a helpful AI assistant.`

  // Collect all available tools
  const tools: any[] = []

  // Add web tools if enabled
  if (webToolsEnabled) {
    tools.push(fetchUrlTool, websearchTool)
    systemPrompt += ` You have access to tools.

IMPORTANT: When a user asks you to search the web, look up information online, or find current/recent information, you MUST use the web_search tool. Do not say you cannot access real-time information - use the tools available to you.

Available tools:
- web_search: Search the web for current information. Use this when users ask about current events, recent information, or anything that requires up-to-date data.
- fetch_url: Fetch content from a specific URL. Use this to get detailed information from web pages.

IMPORTANT: You can and MUST chain multiple tools together when needed. For example:
- If you search the web and find URLs, use fetch_url to get the full content from those URLs.
- Always use tools in sequence when needed to gather complete information.
- Continue using tools until you have all the information needed to fully answer the user's question.

Always use tools when they would help provide better, more accurate information to the user.`
  }

  // Load MCP tools if MCP config is provided
  if (mcpConfig && typeof mcpConfig === 'object' && Object.keys(mcpConfig).length > 0) {
    try {
      console.log('[AI Service] Loading MCP tools with config:', JSON.stringify(mcpConfig, null, 2))
      const mcpTools = await loadMCPTools(mcpConfig)
      console.log(`[AI Service] Loaded ${mcpTools.length} MCP tool(s)`)
      
      if (mcpTools.length > 0) {
        tools.push(...mcpTools)
        console.log(`[AI Service] Added ${mcpTools.length} MCP tool(s) to agent. Total tools: ${tools.length}`)
        
        // List tool names for debugging
        const toolNames = mcpTools.map(tool => tool.name || 'unknown').join(', ')
        console.log(`[AI Service] MCP tool names: ${toolNames}`)
        
        // Update system prompt to mention MCP tools
        if (!systemPrompt.includes('You have access to tools')) {
          systemPrompt += ` You have access to tools.`
        }
        systemPrompt += `\n\nYou also have access to additional tools from MCP (Model Context Protocol) servers: ${toolNames}. 

IMPORTANT: You can and should chain multiple tools together when needed. For example:
- If you need to first resolve a library ID and then get its documentation, use both tools in sequence.
- If you need to search for information and then fetch a URL, use both tools.
- Always use the results from one tool to inform your next tool call.
- Continue using tools until you have gathered all necessary information to answer the user's question completely.

Use these tools when appropriate to provide better assistance.`
      } else {
        console.warn('[AI Service] MCP config provided but no tools were loaded')
      }
    } catch (error) {
      console.error('[AI Service] Error loading MCP tools:', error)
      // Continue without MCP tools if there's an error
    }
  } else {
    console.log('[AI Service] No MCP config provided or config is empty')
  }

  if (customInstructions && customInstructions.trim()) {
    systemPrompt = `${systemPrompt}\n\n<custom_instructions>\n${customInstructions.trim()}\n</custom_instructions>`
  }

  // Configure middleware to allow multiple tool calls in sequence
  // Set a high limit to allow tool chaining (e.g., resolve-library-id -> get-library-docs)
  const toolCallLimiter = toolCallLimitMiddleware({
    threadLimit: 50, // Maximum tool calls per conversation thread
    runLimit: 20,    // Maximum tool calls per single run/response
    exitBehavior: 'continue' // Continue execution even if limit is reached (shouldn't happen with these limits)
  })

  const agent = createAgent({
    model: llm,
    tools: tools,
    systemPrompt,
    middleware: [toolCallLimiter]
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
  customInstructions?: string,
  webToolsEnabled: boolean = true,
  mcpConfig: Record<string, any> | null = null
): Promise<string> {
  try {
    const langchainMessages = convertMessagesToLangChain(conversationHistory)
    const agent = await createLangChainAgent(model, customInstructions, webToolsEnabled, mcpConfig)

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
 * Generate AI response with streaming (content only - for backward compatibility)
 */
export async function* generateAIResponseStream(
  userMessage: string,
  conversationHistory: Message[],
  model: string = 'llama2',
  customInstructions?: string,
  webToolsEnabled: boolean = true,
  mcpConfig: Record<string, any> | null = null,
  abortSignal?: AbortSignal
): AsyncGenerator<string, void, unknown> {
  for await (const event of generateAIResponseStreamWithEvents(
    userMessage,
    conversationHistory,
    model,
    customInstructions,
    webToolsEnabled,
    mcpConfig,
    abortSignal
  )) {
    if (event.type === 'content') {
      yield event.chunk
    }
  }
}

/**
 * Generate AI response with regular LLM streaming (no tools)
 * Fallback for models that don't support tool calling
 */
async function* generateRegularLLMStream(
  userMessage: string,
  conversationHistory: Message[],
  model: string,
  customInstructions?: string,
  abortSignal?: AbortSignal
): AsyncGenerator<StreamingEvent, void, unknown> {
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
      yield { type: 'content', chunk: content }
    }
  }
}

/**
 * Generate AI response with streaming events (content + tool calls)
 * Falls back to regular streaming if model doesn't support tools
 */
export async function* generateAIResponseStreamWithEvents(
  userMessage: string,
  conversationHistory: Message[],
  model: string = 'llama2',
  customInstructions?: string,
  webToolsEnabled: boolean = true,
  mcpConfig: Record<string, any> | null = null,
  abortSignal?: AbortSignal
): AsyncGenerator<StreamingEvent, void, unknown> {
  try {
    const langchainMessages = convertMessagesToLangChain(conversationHistory)
    const agent = await createLangChainAgent(model, customInstructions, webToolsEnabled, mcpConfig)

    const allMessages = [...langchainMessages, new HumanMessage(userMessage)]

    // Debug: log what we're sending to the agent
    console.log('Agent invocation:', {
      messageCount: allMessages.length,
      lastMessage: userMessage.substring(0, 100),
      model
    })

    // Use both "updates" and "messages" modes:
    // - "updates" gives us tool call events and state changes
    // - "messages" gives us incremental token streaming
    const stream = await agent.stream(
      { messages: allMessages },
      { streamMode: ['updates', 'messages'] }
    )

    console.log('Stream started, waiting for chunks...')

    const seenToolCalls = new Set<string>()
    const pendingToolCalls = new Map<
      string,
      { toolName: string; args: Record<string, any> }
    >()
    let toolsCompleted = false

    for await (const chunk of stream) {
      // Check if stream was cancelled
      if (abortSignal?.aborted) {
        return
      }

      // Chunk is a tuple: [streamMode, content]
      const [mode, content] = Array.isArray(chunk) ? chunk : ['updates', chunk]

      // Debug: log stream mode and content structure
      if (mode === 'updates') {
        const stepNames = Object.keys(content as any)
        console.log('Updates chunk received, steps:', stepNames)
      }

      if (mode === 'updates') {
        // Handle tool calls and state updates
        for (const [stepName, stepContent] of Object.entries(content as any)) {
          const messages = (stepContent as any)?.messages || []

          console.log(`Step "${stepName}": ${messages.length} messages`)

          for (const msg of messages) {
            // Handle different message formats
            const msgData = msg.kwargs || msg
            const msgType = msg.constructor?.name || msg.getType?.() || ''

            // Check for tool calls (from model step)
            // LangChain uses 'model_request' as the step name
            if (stepName === 'model' || stepName === 'model_request') {
              const toolCalls = msgData.tool_calls || []
              console.log(
                'Model step - tool_calls:',
                toolCalls.length,
                'content present:',
                !!msgData.content
              )

              if (
                toolCalls &&
                Array.isArray(toolCalls) &&
                toolCalls.length > 0
              ) {
                console.log(
                  'Tool calls found:',
                  toolCalls.map((tc: any) => ({
                    name: tc.name || tc.function?.name,
                    id: tc.id
                  }))
                )
                for (const toolCall of toolCalls) {
                  const toolCallId = toolCall.id || randomUUID()

                  // Only emit if we haven't seen this tool call
                  if (!seenToolCalls.has(toolCallId)) {
                    seenToolCalls.add(toolCallId)

                    const toolName =
                      toolCall.name || toolCall.function?.name || 'unknown'
                    let args: Record<string, any> = {}

                    if (toolCall.args) {
                      args = toolCall.args
                    } else if (toolCall.function?.arguments) {
                      try {
                        args =
                          typeof toolCall.function.arguments === 'string'
                            ? JSON.parse(toolCall.function.arguments)
                            : toolCall.function.arguments
                      } catch {
                        args = {}
                      }
                    }

                    pendingToolCalls.set(toolCallId, { toolName, args })

                    yield {
                      type: 'tool_call',
                      event: {
                        type: 'tool_call_start',
                        toolName,
                        toolCallId,
                        args
                      }
                    }
                  }
                }
              }
            }

            // Check for tool results (from tools step)
            // Tool results can come as ToolMessage instances or in the tools step
            if (
              stepName === 'tools' ||
              msgType.includes('ToolMessage') ||
              msgType === 'ToolMessage'
            ) {
              // Tool result message - check multiple possible formats
              // In LangChain, ToolMessage has properties directly on msg, not in msgData
              const toolName =
                msg.name || msgData.name || (msg as any).tool || 'unknown'

              const toolResult =
                msg.content ||
                msgData.content ||
                msgData.result ||
                (msg as any).result ||
                ''

              // Try to find the tool call ID - check msg.tool_call_id first (LangChain ToolMessage format)
              // The terminal shows tool_call_id is in the message keys
              const toolId =
                (msg as any).tool_call_id ||
                msg.tool_call_id ||
                msgData.tool_call_id ||
                msgData.id ||
                msg.id ||
                (msg as any).toolCallId ||
                ''

              // Debug logging (can be removed later)
              if (stepName === 'tools') {
                console.log('Tool result detected:', {
                  stepName,
                  toolName,
                  toolId,
                  hasResult: !!toolResult,
                  msgType,
                  msgData: Object.keys(msgData),
                  msgKeys: Object.keys(msg)
                })
              }

              if (
                toolName &&
                toolName !== 'unknown' &&
                toolResult !== undefined &&
                toolResult !== ''
              ) {
                // Find the corresponding pending tool call
                let finalToolId = toolId

                // If we don't have a tool ID, try to match by tool name
                if (!finalToolId && pendingToolCalls.size > 0) {
                  const pendingEntries = Array.from(pendingToolCalls.entries())
                  for (const [pendingId, pendingCall] of pendingEntries) {
                    if (pendingCall.toolName === toolName) {
                      finalToolId = pendingId
                      break
                    }
                  }
                  // If still no match, use the first pending one
                  if (!finalToolId) {
                    finalToolId = Array.from(pendingToolCalls.keys())[0]
                  }
                }

                // If we still don't have a tool ID, use the one from the message
                // This handles the case where tool calls weren't detected in the model step
                if (!finalToolId) {
                  // Try to get it from the message directly
                  finalToolId =
                    (msg as any).tool_call_id || toolId || randomUUID()

                  // If we missed the tool call start, emit it now retroactively
                  if (
                    !seenToolCalls.has(finalToolId) &&
                    !pendingToolCalls.has(finalToolId)
                  ) {
                    console.log(
                      'Missed tool call start, emitting retroactively:',
                      { toolName, toolCallId: finalToolId }
                    )

                    // Try to extract args from the message if available
                    const args = (msg as any).args || msgData.args || {}

                    pendingToolCalls.set(finalToolId, { toolName, args })
                    seenToolCalls.add(finalToolId)

                    yield {
                      type: 'tool_call',
                      event: {
                        type: 'tool_call_start',
                        toolName,
                        toolCallId: finalToolId,
                        args
                      }
                    }
                  }
                }

                if (finalToolId && pendingToolCalls.has(finalToolId)) {
                  pendingToolCalls.delete(finalToolId)
                }

                const resultStr =
                  typeof toolResult === 'string'
                    ? toolResult
                    : JSON.stringify(toolResult)

                console.log('Yielding tool_call_end:', {
                  toolName,
                  toolCallId: finalToolId,
                  resultLength: resultStr.length
                })

                yield {
                  type: 'tool_call',
                  event: {
                    type: 'tool_call_end',
                    toolName,
                    toolCallId: finalToolId,
                    result: resultStr
                  }
                }

                // Mark tools as completed if all pending calls are done
                if (pendingToolCalls.size === 0) {
                  toolsCompleted = true
                  console.log('All tools completed')
                }
              } else {
                console.log('Tool result skipped:', {
                  toolName,
                  hasResult: !!toolResult,
                  toolResultType: typeof toolResult
                })
              }
            }
          }
        }
      } else if (mode === 'messages') {
        // Handle incremental content streaming
        // Only stream content after tools have completed (if there were any)
        const [message, metadata] = Array.isArray(content)
          ? content
          : [content, {}]

        if (
          message &&
          (message.constructor?.name?.includes('AIMessage') ||
            message.getType?.() === 'ai')
        ) {
          // Only yield content if:
          // 1. There are no tool calls at all (normal response), OR
          // 2. There are no pending tool calls (all tools completed), OR
          // 3. Tools have been marked as completed
          const hasNoToolCalls = seenToolCalls.size === 0
          const allToolsCompleted =
            pendingToolCalls.size === 0 && seenToolCalls.size > 0

          if (hasNoToolCalls || allToolsCompleted || toolsCompleted) {
            const msgContent = message.content

            if (msgContent) {
              let contentStr = ''

              if (typeof msgContent === 'string') {
                contentStr = msgContent
              } else if (Array.isArray(msgContent)) {
                contentStr = msgContent
                  .map((block: any) => {
                    if (typeof block === 'string') return block
                    return block.text || block.content || String(block)
                  })
                  .filter(Boolean)
                  .join('')
              } else {
                contentStr = String(msgContent)
              }

              // Yield content chunk (messages mode gives us incremental chunks)
              if (contentStr) {
                yield { type: 'content', chunk: contentStr }
              }
            }
          }
        }
      }
    }
  } catch (error) {
    // Don't throw error if stream was cancelled
    if (abortSignal?.aborted) {
      return
    }

    if (error instanceof Error) {
      // Check if error is about tools not being supported
      // Common error messages: "does not support tools", "tool calling not supported", etc.
      const errorLower = error.message.toLowerCase()
      if (
        errorLower.includes('does not support tools') ||
        errorLower.includes('does not support tool') ||
        errorLower.includes('tool calling') ||
        errorLower.includes('tool_calls') ||
        errorLower.includes('tool support') ||
        errorLower.includes('function calling') ||
        errorLower.includes('functions not supported')
      ) {
        // Fall back to regular LLM streaming without tools
        console.log(
          `Model ${model} does not support tools, falling back to regular streaming`
        )
        yield* generateRegularLLMStream(
          userMessage,
          conversationHistory,
          model,
          customInstructions,
          abortSignal
        )
        return
      }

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
