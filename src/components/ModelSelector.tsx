import React, { useState, useEffect, useRef } from 'react'

interface ModelSelectorProps {
  selectedModel: string | null
  onSelectModel: (model: string) => void
  disabled?: boolean
}

export function ModelSelector({
  selectedModel,
  onSelectModel,
  disabled = false
}: ModelSelectorProps) {
  const [models, setModels] = useState<string[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    loadModels()
  }, [])

  // Reload models when dropdown opens
  useEffect(() => {
    if (isOpen) {
      loadModels()
    }
  }, [isOpen])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const loadModels = async () => {
    setLoading(true)
    try {
      console.log('Loading Ollama models...')
      const modelList = await window.electronAPI.getOllamaModels()
      console.log('Received models:', modelList)
      setModels(modelList)
      if (modelList.length === 0) {
        console.warn(
          'No models received from Ollama. Check if Ollama is running on http://127.0.0.1:11434'
        )
      }
    } catch (error) {
      console.error('Error loading models:', error)
      setModels([])
    } finally {
      setLoading(false)
    }
  }

  const filteredModels = models.filter(model =>
    model.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleSelect = (model: string) => {
    onSelectModel(model)
    setIsOpen(false)
    setSearchQuery('')
  }

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <button
        className="flex items-center justify-between gap-2 px-3 py-2 bg-bg-secondary border border-border rounded-md text-[13px] text-text cursor-pointer transition-all duration-150 min-w-[150px] hover:bg-hover hover:border-text-tertiary disabled:opacity-50 disabled:cursor-not-allowed"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        title={selectedModel || 'Select a model'}
      >
        <span className="flex-1 text-left overflow-hidden text-ellipsis whitespace-nowrap">
          {selectedModel || 'Select Model'}
        </span>
        <span className="text-[10px] text-text-secondary flex-shrink-0">{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div className="absolute top-[calc(100%+4px)] left-0 min-w-[300px] w-max max-w-[500px] bg-bg border border-border rounded-lg shadow-[0_4px_12px_rgba(0,0,0,0.15)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.4)] z-[1000] max-h-[300px] flex flex-col overflow-hidden">
          <div className="p-2 border-b border-border flex gap-2 items-center">
            <input
              type="text"
              placeholder="Search models..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              autoFocus
              className="flex-1 px-2.5 py-1.5 border border-border rounded text-[13px] outline-none transition-colors duration-150 bg-bg text-text focus:border-primary focus:shadow-[0_0_0_3px_rgba(0,122,255,0.1)] dark:focus:shadow-[0_0_0_3px_rgba(10,132,255,0.2)]"
            />
            <button
              className="w-8 h-8 p-0 border border-border bg-bg-secondary rounded cursor-pointer flex items-center justify-center text-base transition-all duration-150 flex-shrink-0 hover:bg-hover hover:border-text-tertiary disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={loadModels}
              title="Refresh models"
              disabled={loading}
            >
              {loading ? '⟳' : '↻'}
            </button>
          </div>
          <div className="overflow-y-auto max-h-[250px] scrollbar-thin-sm">
            {loading ? (
              <div className="p-4 text-center text-[13px] text-text-secondary">Loading models...</div>
            ) : filteredModels.length === 0 ? (
              <div className="p-4 text-center text-[13px] text-text-secondary">
                {searchQuery
                  ? 'No models found'
                  : 'No models available. Make sure Ollama is running.'}
              </div>
            ) : (
              filteredModels.map(model => (
                <button
                  key={model}
                  className={`w-full px-3 py-2.5 text-left bg-transparent border-none text-[13px] text-text cursor-pointer transition-colors duration-150 ${
                    selectedModel === model ? 'bg-active font-medium' : 'hover:bg-hover'
                  }`}
                  onClick={() => handleSelect(model)}
                >
                  {model}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
