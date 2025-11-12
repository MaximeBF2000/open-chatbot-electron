import React from 'react';
import ReactDOM from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeProvider } from './contexts/ThemeContext';

// Add console logging to debug
console.log('main.tsx: Starting app initialization...');

// Error boundary for catching initialization errors
try {
  console.log('main.tsx: Attempting to import App...');
  
  // Dynamic import to catch module loading errors
  import('./App').then(({ default: App }) => {
    console.log('main.tsx: App module loaded successfully');
    
    const rootElement = document.getElementById('root');
    if (!rootElement) {
      console.error('main.tsx: Root element not found!');
      return;
    }
    
    console.log('main.tsx: Rendering App...');
    ReactDOM.createRoot(rootElement).render(
      <React.StrictMode>
        <ThemeProvider>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </ThemeProvider>
      </React.StrictMode>
    );
    console.log('main.tsx: App rendered successfully');
  }).catch((error) => {
    console.error('main.tsx: Failed to load App module:', error);
    const root = document.getElementById('root');
    if (root) {
      root.innerHTML = `
        <div style="padding: 20px; font-family: system-ui;">
          <h1>Error Loading Application Module</h1>
          <p>Failed to load the App component. Check the console for details.</p>
          <pre style="background: #f5f5f5; padding: 10px; border-radius: 4px; overflow: auto;">
${error instanceof Error ? error.stack : String(error)}
          </pre>
        </div>
      `;
    }
  });
} catch (error) {
  console.error('main.tsx: Failed to initialize:', error);
  const root = document.getElementById('root');
  if (root) {
    root.innerHTML = `
      <div style="padding: 20px; font-family: system-ui;">
        <h1>Error Loading Application</h1>
        <p>There was an error loading the application. Please check the console for details.</p>
        <pre style="background: #f5f5f5; padding: 10px; border-radius: 4px; overflow: auto;">
${error instanceof Error ? error.stack : String(error)}
        </pre>
      </div>
    `;
  }
}
