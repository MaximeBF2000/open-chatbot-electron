# Open Chatbot UI

A beautiful, local-first AI chatbot desktop application built with Electron, React, and TypeScript.

## Features

- 💬 **Conversations**: Create and manage multiple chat conversations
- 🧠 **Chat Memory**: Persistent conversation history stored locally
- ✏️ **Edit Messages**: Edit previous messages and regenerate responses
- 🔄 **Regenerate**: Regenerate AI responses with a single click
- 🎨 **Modern UI**: Clean, Apple-inspired design for a premium experience
- 🔒 **Privacy First**: Everything runs locally, no account required
- 🤖 **AI Integration**: Configurable for local AI models (Ollama, LM Studio, etc.)

## Tech Stack

- **Electron**: Desktop application framework
- **React**: UI library
- **TypeScript**: Type safety
- **Vite**: Fast build tool and dev server
- **Node.js**: Backend runtime

## Project Structure

```
open_chatbot_ui/
├── src/                    # React renderer process
│   ├── components/        # UI components
│   ├── hooks/            # React hooks
│   ├── stores/           # State management
│   ├── types/            # TypeScript types
│   └── App.tsx           # Main React component
├── electron/              # Electron main process
│   ├── main.ts           # Main process entry
│   ├── preload.ts        # Preload script
│   └── ipc/              # IPC handlers
├── dist/                  # Built renderer files
├── dist-electron/        # Built main process files
└── data/                  # Local data storage (conversations)
```

## Development

### Prerequisites

- Node.js 18+
- npm or yarn

### Setup

```bash
npm install
```

### Run Development

```bash
npm run electron:dev
```

This will:

1. Start the Vite dev server for React
2. Launch Electron when the server is ready

### Build

```bash
npm run build
```

This will build the app and create distributables in the `release/` directory.

## Architecture

### Main Process (Electron)

- Manages application lifecycle
- Handles file system operations (saving conversations)
- Manages IPC communication
- Handles AI model integration

### Renderer Process (React)

- UI rendering and user interactions
- State management
- Communication with main process via IPC

### Data Storage

- Conversations are stored as JSON files in `data/conversations/`
- Each conversation is a separate file
- No external dependencies or databases

## AI Integration

The app is designed to work with local AI models. You can configure:

- Ollama (recommended for local models)
- LM Studio
- Custom API endpoints

Configuration is done through the settings UI (coming soon).

## License

MIT
