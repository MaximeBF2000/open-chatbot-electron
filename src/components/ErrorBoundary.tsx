import React, { Component, ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-10 font-sans max-w-[800px] mx-auto">
          <h1 className="text-danger mb-4">
            Application Error
          </h1>
          <p className="mb-6 text-text-secondary">
            Something went wrong. Please check the details below and try
            refreshing the page.
          </p>
          {this.state.error && (
            <div className="bg-bg-secondary p-4 rounded-lg overflow-auto mb-6">
              <h3 className="mt-0 mb-2">Error Details:</h3>
              <pre className="m-0 whitespace-pre-wrap break-words text-xs text-text">
                {this.state.error.toString()}
                {this.state.error.stack && `\n\n${this.state.error.stack}`}
              </pre>
            </div>
          )}
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 text-base bg-primary text-white border-none rounded-lg cursor-pointer"
          >
            Reload Application
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

