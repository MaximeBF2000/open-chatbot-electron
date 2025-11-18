import React from 'react'
import ReactDOM from 'react-dom/client'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ThemeProvider } from './contexts/ThemeContext'
import { ToastProvider } from './contexts/ToastContext'

// Error boundary for catching initialization errors
try {
  // Dynamic import to catch module loading errors
  import('./App')
    .then(({ default: App }) => {
      const rootElement = document.getElementById('root')
      if (!rootElement) return

      ReactDOM.createRoot(rootElement).render(
        <React.StrictMode>
          <ThemeProvider>
            <ToastProvider>
              <ErrorBoundary>
                <App />
              </ErrorBoundary>
            </ToastProvider>
          </ThemeProvider>
        </React.StrictMode>
      )
    })
    .catch(error => {
      const root = document.getElementById('root')
      if (root) {
        root.innerHTML = `
        <div style="padding: 20px; font-family: system-ui;">
          <h1>Error Loading Application Module</h1>
          <p>Failed to load the App component. Check the console for details.</p>
          <pre style="background: #f5f5f5; padding: 10px; border-radius: 4px; overflow: auto;">
${error instanceof Error ? error.stack : String(error)}
          </pre>
        </div>
      `
      }
    })
} catch (error) {
  const root = document.getElementById('root')
  if (root) {
    root.innerHTML = `
      <div style="padding: 20px; font-family: system-ui;">
        <h1>Error Loading Application</h1>
        <p>There was an error loading the application. Please check the console for details.</p>
        <pre style="background: #f5f5f5; padding: 10px; border-radius: 4px; overflow: auto;">
${error instanceof Error ? error.stack : String(error)}
        </pre>
      </div>
    `
  }
}
