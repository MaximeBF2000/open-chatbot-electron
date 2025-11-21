# Open Chatbot UI

A beautiful, local-first AI chatbot desktop application built with Electron, React, and TypeScript.

![Open Chatbot UI](./public/assets/open-chatbot.png)

## Features

- 💬 **Conversations**: Create and manage multiple chat conversations
- 🧠 **Chat Memory**: Persistent conversation history stored locally
- ✏️ **Edit Messages**: Edit previous messages and regenerate responses
- 🔄 **Regenerate**: Regenerate AI responses with a single click
- 🎨 **Modern UI**: Clean, Apple-inspired design for a premium experience
- 🔒 **Privacy First**: Everything runs locally, no account required
- 🤖 **AI Integration**: Configurable for local AI models (Ollama, LM Studio, etc.)
- 📝 **Custom Instructions**: Custom instructions to personalize the AI assistant to each user
- 🔍 **Web Search**: Real web search powered by SearXNG (privacy-respecting metasearch engine)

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

## Web Search with SearXNG

The app includes real web search functionality powered by SearXNG, a privacy-respecting metasearch engine. SearXNG aggregates results from multiple search engines (Google, Bing, DuckDuckGo, etc.) without tracking users.

### Setting Up SearXNG

1. **Prerequisites**: Install [Docker](https://www.docker.com/get-started)

2. **Start SearXNG**:

   ```bash
   npm run searxng:start
   ```

3. **Verify it's running**:
   - Open http://localhost:8888 in your browser
   - Or check status: `npm run searxng:status`

### SearXNG Commands

- `npm run searxng:setup` - Initial setup (run once)
- `npm run searxng:start` - Start SearXNG
- `npm run searxng:stop` - Stop SearXNG
- `npm run searxng:logs` - View logs
- `npm run searxng:status` - Check status

For detailed information, see [searxng/README.md](searxng/README.md).

## License

MIT
