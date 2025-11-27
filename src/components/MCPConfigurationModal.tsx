import { useState, useEffect, useRef } from 'react'
import { useLocalStorageState } from '../hooks/useLocalStorageState'
import { useToast } from '../contexts/ToastContext'
import { useTheme } from '../contexts/ThemeContext'
import AceEditor from 'react-ace'
import 'ace-builds/src-noconflict/mode-json'
import 'ace-builds/src-noconflict/theme-monokai'
import 'ace-builds/src-noconflict/theme-github'
import 'ace-builds/src-noconflict/ext-language_tools'

interface MCPConfigurationModalProps {
  onClose: () => void
}

export function MCPConfigurationModal({
  onClose
}: MCPConfigurationModalProps) {
  const { isDarkMode } = useTheme()
  const [mcpEnabled, setMcpEnabled] = useLocalStorageState<boolean>(
    'openchatbot:mcpEnabled',
    false
  )
  const [mcpConfigJson, setMcpConfigJson] = useLocalStorageState<string>(
    'openchatbot:mcpConfigJson',
    '{}'
  )
  const [localJson, setLocalJson] = useState<string>('{}')
  const [jsonError, setJsonError] = useState<string | null>(null)
  const { toast } = useToast()

  // Initialize JSON from config when modal opens
  useEffect(() => {
    try {
      setLocalJson(mcpConfigJson || '{}')
      setJsonError(null)
    } catch (error) {
      setJsonError('Failed to load configuration')
      setLocalJson('{}')
    }
  }, [mcpConfigJson])

  const handleSave = () => {
    try {
      // Parse JSON
      const parsed = JSON.parse(localJson)
      
      // Validate it's an object
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('Configuration must be a JSON object')
      }

      // Validate structure matches MultiServerMCPClient expectations
      // Each key should be a server name, and value should have transport and either command/args or url
      for (const [serverName, serverConfig] of Object.entries(parsed)) {
        if (typeof serverConfig !== 'object' || serverConfig === null || Array.isArray(serverConfig)) {
          throw new Error(`Server "${serverName}" must be an object`)
        }
        
        const config = serverConfig as any
        
        if (!config.transport || !['stdio', 'sse', 'http'].includes(config.transport)) {
          throw new Error(`Server "${serverName}" must have a valid "transport" (stdio, sse, or http)`)
        }
        
        if (config.transport === 'stdio') {
          if (!config.command || typeof config.command !== 'string') {
            throw new Error(`Server "${serverName}" (stdio) must have a "command" string`)
          }
          if (config.args && !Array.isArray(config.args)) {
            throw new Error(`Server "${serverName}" (stdio) "args" must be an array`)
          }
        } else {
          if (!config.url || typeof config.url !== 'string') {
            throw new Error(`Server "${serverName}" (${config.transport}) must have a "url" string`)
          }
        }
      }

      setMcpConfigJson(localJson)
      setJsonError(null)
      toast.success('MCP configuration saved successfully')
      onClose()
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Invalid JSON'
      setJsonError(errorMessage)
      toast.error(`Invalid configuration: ${errorMessage}`)
    }
  }

  const handleCancel = () => {
    // Reset to saved value
    setLocalJson(mcpConfigJson || '{}')
    setJsonError(null)
    onClose()
  }

  const handleJsonChange = (value: string) => {
    setLocalJson(value)
    // Clear error when user starts typing
    if (jsonError) {
      setJsonError(null)
    }
  }

  // Handle Escape key to close
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCancel()
      }
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [])

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      onClick={e => {
        if (e.target === e.currentTarget) {
          handleCancel()
        }
      }}
    >
      <div
        className="bg-bg border border-border rounded-xl shadow-xl w-full max-w-4xl max-h-[85vh] flex flex-col m-4"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-xl font-semibold text-text">
            Configure MCP Servers
          </h2>
          <button
            onClick={handleCancel}
            className="text-text-secondary hover:text-text text-2xl leading-none w-8 h-8 flex items-center justify-center rounded hover:bg-hover transition-colors"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="space-y-2">
            <p className="text-sm text-text-secondary">
              Model Context Protocol (MCP) enables your AI assistant to connect
              to external data sources, tools, and workflows. Configure MCP
              servers using JSON format that will be passed directly to MultiServerMCPClient.
            </p>
          </div>

          {/* Enable Toggle */}
          <div className="flex items-center justify-between py-3 px-4 bg-hover rounded-lg">
            <div className="flex items-center gap-2.5 flex-1">
              <span className="text-lg flex items-center justify-center w-5 h-5">
                🔌
              </span>
              <div>
                <span className="text-sm font-medium text-text block">
                  Enable MCP
                </span>
                <span className="text-xs text-text-tertiary">
                  Allow the assistant to use MCP tools
                </span>
              </div>
            </div>
            <div
              className={`relative w-11 h-[26px] rounded-[13px] border-none cursor-pointer transition-colors duration-300 p-0 shrink-0 ${
                mcpEnabled
                  ? 'bg-primary hover:bg-primary-hover'
                  : 'bg-toggle hover:bg-toggle-hover'
              }`}
              onClick={() => setMcpEnabled(!mcpEnabled)}
              aria-label="Toggle MCP"
              role="switch"
              aria-checked={mcpEnabled}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-[22px] h-[22px] bg-white rounded-full transition-transform duration-300 shadow-[0_2px_4px_rgba(0,0,0,0.2)] ${
                  mcpEnabled ? 'translate-x-[18px]' : ''
                }`}
              ></span>
            </div>
          </div>

          {/* JSON Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-text">
                MCP Configuration (JSON)
              </label>
              {jsonError && (
                <span className="text-xs text-red-500">{jsonError}</span>
              )}
            </div>
            <div className="border border-border rounded-lg overflow-hidden bg-bg">
              <AceEditor
                mode="json"
                theme={isDarkMode ? 'monokai' : 'github'}
                value={localJson}
                onChange={handleJsonChange}
                name="mcp-config-editor"
                editorProps={{ $blockScrolling: true }}
                width="100%"
                height="400px"
                fontSize={13}
                showPrintMargin={false}
                showGutter={true}
                highlightActiveLine={true}
                setOptions={{
                  enableBasicAutocompletion: true,
                  enableLiveAutocompletion: true,
                  enableSnippets: true,
                  showLineNumbers: true,
                  tabSize: 2,
                  useWorker: false
                }}
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
                  backgroundColor: 'transparent'
                }}
                className="mcp-ace-editor"
              />
            </div>
            {jsonError && (
              <p className="text-xs text-red-500 mt-1">
                Please fix the JSON syntax error before saving.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3">
          <button
            onClick={handleCancel}
            className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text bg-transparent hover:bg-hover rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
