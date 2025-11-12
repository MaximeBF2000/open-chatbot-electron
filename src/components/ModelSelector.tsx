import React, { useState, useEffect, useRef } from 'react'
import './ModelSelector.css'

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
    <div className="model-selector" ref={dropdownRef}>
      <button
        className="model-selector-button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        title={selectedModel || 'Select a model'}
      >
        <span className="model-selector-label">
          {selectedModel || 'Select Model'}
        </span>
        <span className="model-selector-arrow">{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div className="model-selector-dropdown">
          <div className="model-selector-search">
            <input
              type="text"
              placeholder="Search models..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              autoFocus
              className="model-selector-input"
            />
            <button
              className="model-selector-refresh"
              onClick={loadModels}
              title="Refresh models"
              disabled={loading}
            >
              {loading ? '⟳' : '↻'}
            </button>
          </div>
          <div className="model-selector-list">
            {loading ? (
              <div className="model-selector-loading">Loading models...</div>
            ) : filteredModels.length === 0 ? (
              <div className="model-selector-empty">
                {searchQuery
                  ? 'No models found'
                  : 'No models available. Make sure Ollama is running.'}
              </div>
            ) : (
              filteredModels.map(model => (
                <button
                  key={model}
                  className={`model-selector-option ${
                    selectedModel === model ? 'selected' : ''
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
