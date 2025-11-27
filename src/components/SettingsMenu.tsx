import { useState, useRef, useEffect } from 'react'
import { useTheme } from '../contexts/ThemeContext'
import { useLocalStorageState } from '../hooks/useLocalStorageState'
import { CustomInstructionsModal } from './CustomInstructionsModal'
import { MCPConfigurationModal } from './MCPConfigurationModal'
import { cn } from '@/utils/cn'

export function SettingsMenu() {
  const { isDarkMode, toggleDarkMode } = useTheme()
  const [webToolsEnabled, setWebToolsEnabled] = useLocalStorageState<boolean>(
    'openchatbot:webToolsEnabled',
    true
  )
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isCustomInstructionsOpen, setIsCustomInstructionsOpen] =
    useState(false)
  const [isMCPConfigOpen, setIsMCPConfigOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuRef.current &&
        buttonRef.current &&
        !menuRef.current.contains(event.target as Node) &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false)
      }
    }

    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isMenuOpen])

  return (
    <>
      <div className="p-4 bg-sidebar relative">
        <button
          ref={buttonRef}
          className="w-full px-4 py-2.5 bg-hover hover:bg-active border border-border rounded-lg text-sm font-medium text-text cursor-pointer flex items-center justify-between transition-colors duration-200"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          aria-label="Settings"
        >
          <div className="flex items-center gap-2.5">
            <span className="text-lg flex items-center justify-center w-5 h-5">
              ⚙️
            </span>
            <span>Settings</span>
          </div>
        </button>

        <div
          ref={menuRef}
          className={cn(
            'absolute bottom-full translate-y-2 left-4 right-4 mb-1 bg-bg border border-border rounded-lg shadow-lg z-50 overflow-hidden transition-transform duration-150',
            {
              'opacity-100': isMenuOpen,
              'opacity-0': !isMenuOpen,
              'pointer-events-auto': isMenuOpen,
              'pointer-events-none': !isMenuOpen,
              'translate-y-0': isMenuOpen,
              'translate-y-2': !isMenuOpen
            }
          )}
        >
          {/* Dark Mode Toggle */}
          <div
            className="cursor-pointer flex items-center justify-between py-3 px-3 hover:bg-hover transition-colors duration-150"
            role="button"
            onClick={toggleDarkMode}
          >
            <div className="flex items-center gap-2.5 flex-1">
              <span className="text-lg flex items-center justify-center w-5 h-5">
                🌙
              </span>
              <span className="text-sm font-medium text-text">Dark Mode</span>
            </div>
            <div
              className={`relative w-11 h-[26px] rounded-[13px] border-none cursor-pointer transition-colors duration-300 p-0 shrink-0 ${
                isDarkMode
                  ? 'bg-primary hover:bg-primary-hover'
                  : 'bg-toggle hover:bg-toggle-hover'
              }`}
              aria-label="Toggle dark mode"
              role="switch"
              aria-checked={isDarkMode}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-[22px] h-[22px] bg-white rounded-full transition-transform duration-300 shadow-[0_2px_4px_rgba(0,0,0,0.2)] ${
                  isDarkMode ? 'translate-x-[18px]' : ''
                }`}
              ></span>
            </div>
          </div>

          {/* Web Tools Toggle */}
          <div
            className="cursor-pointer flex items-center justify-between py-3 px-3 hover:bg-hover transition-colors duration-150"
            role="button"
            onClick={() => setWebToolsEnabled(!webToolsEnabled)}
          >
            <div className="flex items-center gap-2.5 flex-1">
              <span className="text-lg flex items-center justify-center w-5 h-5">
                🔍
              </span>
              <span className="text-sm font-medium text-text">Web Tools</span>
            </div>
            <div
              className={`relative w-11 h-[26px] rounded-[13px] border-none cursor-pointer transition-colors duration-300 p-0 shrink-0 ${
                webToolsEnabled
                  ? 'bg-primary hover:bg-primary-hover'
                  : 'bg-toggle hover:bg-toggle-hover'
              }`}
              aria-label="Toggle web tools"
              role="switch"
              aria-checked={webToolsEnabled}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-[22px] h-[22px] bg-white rounded-full transition-transform duration-300 shadow-[0_2px_4px_rgba(0,0,0,0.2)] ${
                  webToolsEnabled ? 'translate-x-[18px]' : ''
                }`}
              ></span>
            </div>
          </div>

          {/* Custom Instructions Button */}
          <button
            className="cursor-pointer w-full flex items-center gap-2.5 py-3 px-3 hover:bg-hover transition-colors duration-150 text-left"
            onClick={() => {
              setIsCustomInstructionsOpen(true)
              setIsMenuOpen(false)
            }}
          >
            <span className="text-lg flex items-center justify-center w-5 h-5">
              ✏️
            </span>
            <span className="text-sm font-medium text-text">
              Custom Instructions
            </span>
          </button>

          {/* MCP Configuration Button */}
          <button
            className="cursor-pointer w-full flex items-center gap-2.5 py-3 px-3 hover:bg-hover transition-colors duration-150 text-left"
            onClick={() => {
              setIsMCPConfigOpen(true)
              setIsMenuOpen(false)
            }}
          >
            <span className="text-lg flex items-center justify-center w-5 h-5">
              🔌
            </span>
            <span className="text-sm font-medium text-text">
              Configure MCP
            </span>
          </button>
        </div>
      </div>

      {isCustomInstructionsOpen && (
        <CustomInstructionsModal
          onClose={() => setIsCustomInstructionsOpen(false)}
        />
      )}

      {isMCPConfigOpen && (
        <MCPConfigurationModal
          onClose={() => setIsMCPConfigOpen(false)}
        />
      )}
    </>
  )
}
