import React from 'react'
import { useTheme } from '../contexts/ThemeContext'
import './Settings.css'

export function Settings() {
  const { isDarkMode, toggleDarkMode } = useTheme()

  return (
    <div className="settings">
      <div className="settings-item">
        <div className="settings-label">
          <span className="settings-icon">🌙</span>
          <span className="settings-text">Dark Mode</span>
        </div>
        <button
          className={`toggle-switch ${isDarkMode ? 'active' : ''}`}
          onClick={toggleDarkMode}
          aria-label="Toggle dark mode"
          role="switch"
          aria-checked={isDarkMode}
        >
          <span className="toggle-slider"></span>
        </button>
      </div>
    </div>
  )
}

