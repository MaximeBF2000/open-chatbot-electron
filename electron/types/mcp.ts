/**
 * MCP (Model Context Protocol) Configuration Types
 * Duplicated from src/types/mcp.ts for use in Electron main process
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

