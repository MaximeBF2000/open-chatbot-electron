/**
 * MCP (Model Context Protocol) Configuration Types
 */

export type MCPTransport = 'stdio' | 'sse' | 'http'

/**
 * Configuration for a single MCP server
 */
export interface MCPServerConfig {
  id: string
  name: string
  enabled: boolean
  transport: MCPTransport
  // For stdio transport
  command?: string
  args?: string[]
  // For SSE/HTTP transport
  url?: string
}

/**
 * Complete MCP configuration
 */
export interface MCPConfiguration {
  enabled: boolean
  servers: MCPServerConfig[]
}

/**
 * Default MCP configuration
 */
export const DEFAULT_MCP_CONFIG: MCPConfiguration = {
  enabled: false,
  servers: []
}
