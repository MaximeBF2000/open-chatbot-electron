import React from 'react'
import { useTheme } from '../contexts/ThemeContext'

export function Settings() {
  const { isDarkMode, toggleDarkMode } = useTheme()

  return (
    <div className="p-4 border-t border-border bg-sidebar">
      <div className="flex items-center justify-between py-2">
        <div className="flex items-center gap-2.5 flex-1">
          <span className="text-lg flex items-center justify-center w-6 h-6">🌙</span>
          <span className="text-sm font-medium text-text">Dark Mode</span>
        </div>
        <button
          className={`relative w-11 h-[26px] rounded-[13px] border-none cursor-pointer transition-colors duration-300 p-0 flex-shrink-0 ${
            isDarkMode ? 'bg-primary hover:bg-primary-hover' : 'bg-toggle hover:bg-toggle-hover'
          }`}
          onClick={toggleDarkMode}
          aria-label="Toggle dark mode"
          role="switch"
          aria-checked={isDarkMode}
        >
          <span className={`absolute top-0.5 left-0.5 w-[22px] h-[22px] bg-white rounded-full transition-transform duration-300 shadow-[0_2px_4px_rgba(0,0,0,0.2)] ${isDarkMode ? 'translate-x-[18px]' : ''}`}></span>
        </button>
      </div>
    </div>
  )
}

