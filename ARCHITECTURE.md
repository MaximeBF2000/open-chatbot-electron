# Architecture Document

## Overview

Open Chatbot UI follows a standard Electron application architecture with a clear separation between the main process (Node.js) and the renderer process (React).

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────┐
│                    Electron App                          │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  ┌──────────────────┐         ┌──────────────────┐      │
│  │  Main Process    │◄───────►│  Renderer Process│      │
│  │  (Node.js)       │   IPC   │  (React)         │      │
│  └──────────────────┘         └──────────────────┘      │
│         │                            │                   │
│         │                            │                   │
│         ▼                            ▼                   │
│  ┌──────────────┐            ┌──────────────┐          │
│  │ File System  │            │   UI Layer   │          │
│  │ (Conversations)│          │  (Components)│          │
│  └──────────────┘            └──────────────┘          │
│                                                           │
└─────────────────────────────────────────────────────────┘
```

## Project Structure

```
open_chatbot_ui/
├── electron/              # Main process (Node.js)
│   ├── main.ts           # Entry point, window management, IPC handlers
│   ├── preload.ts        # Bridge between main and renderer
│   └── vite.config.ts    # Build config for Electron
│
├── src/                   # Renderer process (React)
│   ├── components/       # UI components
│   │   ├── Sidebar.tsx   # Conversation list
│   │   ├── ChatArea.tsx  # Main chat interface
│   │   ├── Message.tsx   # Individual message component
│   │   └── MessageInput.tsx # Message input field
│   │
│   ├── hooks/            # React hooks
│   │   ├── useConversations.ts # Conversation list management
│   │   └── useConversation.ts  # Single conversation management
│   │
│   ├── services/         # Business logic
│   │   └── aiService.ts  # AI integration layer
│   │
│   ├── types/            # TypeScript type definitions
│   │   └── index.ts      # Shared types
│   │
│   ├── App.tsx           # Main React component
│   ├── main.tsx          # React entry point
│   └── index.css           # Global styles
│
├── dist/                  # Built renderer files
├── dist-electron/         # Built main process files
└── data/                  # User data (not in repo)
```

## Data Flow

### 1. Conversation Management

```
User Action → React Component → Hook → IPC → Main Process → File System
                ↓                                    ↓
            UI Update ←─────────────────────────── Response
```

### 2. Message Flow

```
User Types Message
    ↓
MessageInput Component
    ↓
App Component (handleSendMessage)
    ↓
useConversation Hook (addMessage)
    ↓
IPC (save-conversation)
    ↓
Main Process (save to file)
    ↓
AI Service (generateAIResponse)
    ↓
Add Assistant Message
    ↓
UI Update
```

## Key Components

### Main Process (`electron/main.ts`)

- **Responsibilities**:

  - Window management
  - File system operations
  - IPC handlers for conversation CRUD
  - Application lifecycle

- **IPC Handlers**:
  - `get-conversations`: List all conversations
  - `get-conversation`: Load a specific conversation
  - `save-conversation`: Save/update a conversation
  - `delete-conversation`: Delete a conversation

### Preload Script (`electron/preload.ts`)

- **Purpose**: Secure bridge between main and renderer
- **Exposes**: `window.electronAPI` with typed methods
- **Security**: Uses `contextBridge` for safe IPC

### React Components

#### App.tsx

- **Role**: Root component, orchestrates all features
- **State Management**: Uses hooks for conversation and message state
- **Key Functions**:
  - Conversation selection
  - Message sending
  - Message editing
  - Response regeneration

#### Sidebar.tsx

- **Purpose**: Display and manage conversation list
- **Features**:
  - New conversation button
  - Conversation list with titles and dates
  - Delete functionality
  - Active conversation highlighting

#### ChatArea.tsx

- **Purpose**: Main chat interface
- **Features**:
  - Message list rendering
  - Auto-scroll
  - Empty state
  - Message input integration

#### Message.tsx

- **Purpose**: Individual message display
- **Features**:
  - User/assistant message styling
  - Edit mode for user messages
  - Regenerate button for assistant messages
  - Streaming indicator

#### MessageInput.tsx

- **Purpose**: Message input field
- **Features**:
  - Auto-resizing textarea
  - Enter to send (Shift+Enter for new line)
  - Disabled state during generation
  - Send button

## Hooks

### useConversations

- **Purpose**: Manage conversation list
- **Returns**:
  - `conversations`: Array of conversation summaries
  - `loading`: Loading state
  - `error`: Error state
  - `createConversation()`: Create new conversation
  - `deleteConversation(id)`: Delete conversation
  - `refreshConversations()`: Reload list

### useConversation

- **Purpose**: Manage single conversation
- **Returns**:
  - `conversation`: Full conversation object
  - `loading`: Loading state
  - `error`: Error state
  - `addMessage(content, role)`: Add message
  - `updateMessage(id, content)`: Edit message
  - `deleteMessage(id)`: Delete message
  - `regenerateResponse(id)`: Regenerate response
  - `saveConversation(conv)`: Save conversation

## Services

### aiService.ts

- **Purpose**: AI integration layer
- **Current Implementation**: Mock responses
- **Extensible**: Easy to add real AI providers
- **Functions**:
  - `generateAIResponse(userMessage, history)`: Generate AI response
  - `checkAIServiceAvailability()`: Check if AI service is available

## Data Models

### Conversation

```typescript
{
  id: string;
  title: string;
  messages: Message[];
  createdAt: string;
  updatedAt: string;
}
```

### Message

```typescript
{
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  editedAt?: string;
}
```

## File Storage

- **Location**: `app.getPath('userData')/conversations/`
- **Format**: JSON files, one per conversation
- **Naming**: `{conversationId}.json`
- **Structure**: Full conversation object with all messages

## Security Considerations

1. **Context Isolation**: Enabled in Electron
2. **Node Integration**: Disabled in renderer
3. **Preload Script**: Only exposes necessary APIs
4. **No Remote Code**: All code is bundled
5. **Local Storage**: All data stays on user's machine

## Build Process

1. **Development**:

   - Vite dev server for React (port 5173)
   - Electron loads from dev server
   - Hot module replacement for React

2. **Production**:
   - Build React app → `dist/`
   - Build Electron main → `dist-electron/`
   - Package with electron-builder → `release/`

## Extension Points

### Adding New AI Provider

1. Update `aiService.ts`
2. Add provider-specific logic
3. Handle API calls and responses
4. Add error handling

### Adding New Features

1. Add UI components in `src/components/`
2. Add hooks in `src/hooks/` if needed
3. Add IPC handlers in `electron/main.ts` if needed
4. Update types in `src/types/`

## Performance Considerations

- **Lazy Loading**: Components load on demand
- **Virtual Scrolling**: Consider for long conversations (future)
- **Debouncing**: File writes could be debounced (future)
- **Memoization**: React.memo for expensive components (future)
