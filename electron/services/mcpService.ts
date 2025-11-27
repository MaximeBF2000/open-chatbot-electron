/**
 * MCP Service - Manages MCP clients and loads tools
 * 
 * This service handles the creation and management of MCP clients
 * based on the user's configuration, and provides tools to the AI agent.
 */

import { MultiServerMCPClient } from '@langchain/mcp-adapters'
import type { StructuredToolInterface } from '@langchain/core/tools'

/**
 * MCP client instance cache
 * We cache the client to avoid recreating it on every request
 */
let cachedClient: MultiServerMCPClient | null = null
let cachedConfig: string | null = null

/**
 * Get or create MCP client from raw config object
 * The config object is passed directly to MultiServerMCPClient constructor
 */
export async function getMCPClient(
  config: Record<string, any> | null | undefined
): Promise<MultiServerMCPClient | null> {
  // If no config or empty config, return null
  if (!config || typeof config !== 'object' || Object.keys(config).length === 0) {
    cachedClient = null
    cachedConfig = null
    return null
  }

  // Create config hash to check if we need to recreate client
  const configHash = JSON.stringify(config)
  
  // Return cached client if config hasn't changed
  if (cachedClient && cachedConfig === configHash) {
    return cachedClient
  }

  try {
    console.log(`[MCP] Creating client with config:`, JSON.stringify(config, null, 2))
    // Create new client with the config object directly
    const client = new MultiServerMCPClient(config)
    
    // Cache the client
    cachedClient = client
    cachedConfig = configHash
    
    console.log(`[MCP] Created client with ${Object.keys(config).length} server(s)`)
    
    return client
  } catch (error) {
    console.error('[MCP] Error creating client:', error)
    if (error instanceof Error) {
      console.error('[MCP] Error details:', error.message, error.stack)
    }
    cachedClient = null
    cachedConfig = null
    return null
  }
}

/**
 * Load MCP tools from configured servers
 * Returns an array of tools that can be used by the LangChain agent
 */
export async function loadMCPTools(
  config: Record<string, any> | null | undefined
): Promise<StructuredToolInterface[]> {
  try {
    console.log('[MCP] loadMCPTools called with config:', JSON.stringify(config, null, 2))
    const client = await getMCPClient(config)
    
    if (!client) {
      console.warn('[MCP] No client created, returning empty tools array')
      return []
    }

    console.log('[MCP] Client created, fetching tools...')
    // Get tools from the MCP client
    // MultiServerMCPClient.getTools() returns tools from all configured servers
    const tools = await client.getTools()
    
    console.log(`[MCP] Loaded ${tools.length} tool(s) from MCP servers`)
    if (tools.length > 0) {
      const toolNames = tools.map(tool => tool.name || 'unknown').join(', ')
      console.log(`[MCP] Tool names: ${toolNames}`)
    }
    
    return tools
  } catch (error) {
    console.error('[MCP] Error loading tools:', error)
    if (error instanceof Error) {
      console.error('[MCP] Error details:', error.message, error.stack)
    }
    return []
  }
}

/**
 * Clear MCP client cache
 * Useful when configuration changes
 */
export function clearMCPClientCache(): void {
  cachedClient = null
  cachedConfig = null
  console.log('[MCP] Client cache cleared')
}
