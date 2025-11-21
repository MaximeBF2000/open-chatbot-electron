# SearXNG Standalone Integration - Implementation Summary

## Overview

This document describes the complete implementation of SearXNG integration that makes the Electron app work standalone. The implementation includes automatic Docker detection, SearXNG startup, graceful fallback, and UI feedback.

## What Was Implemented

### 1. SearXNG Service (`electron/services/searxngService.ts`)

A comprehensive service that manages the entire SearXNG lifecycle:

- **Docker Detection**: Checks if Docker is installed and running
- **SearXNG Management**: Starts/stops SearXNG containers using Docker Compose
- **Status Monitoring**: Continuously monitors SearXNG availability
- **Path Resolution**: Correctly resolves SearXNG directory in both dev and packaged apps
- **Status Updates**: Notifies listeners when status changes

**Key Features**:
- Automatically detects Docker availability
- Handles both `docker compose` and `docker-compose` commands
- Monitors SearXNG status every 30 seconds
- Provides detailed error messages

### 2. Conditional Web Search Tool

The `websearchTool` is now conditionally included in the AI agent:

- **If SearXNG is available**: Tool is included, web search works
- **If SearXNG is unavailable**: Tool is excluded, AI knows it can't search the web
- **Dynamic checking**: Status is checked each time an agent is created

**Location**: `electron/aiService.ts` - `createLangChainAgent()` function

### 3. IPC Handlers (`electron/ipc/searxngHandlers.ts`)

Exposes SearXNG management to the renderer process:

- `searxng:get-status` - Get current status
- `searxng:start` - Start SearXNG
- `searxng:stop` - Stop SearXNG
- `searxng:status-update` - Real-time status updates (via webContents.send)

### 4. Main Process Integration (`electron/main.ts`)

- **Auto-initialization**: SearXNG service initializes on app startup
- **Status broadcasting**: Sends status updates to all windows
- **Cleanup**: Stops monitoring on app quit

### 5. UI Component (`src/components/SearXNGStatus.tsx`)

A React component that displays SearXNG status in the sidebar:

- **Status Display**: Shows current status with color coding
- **Docker Installation Prompt**: Guides users to install Docker if needed
- **Action Buttons**: Allows users to start/stop SearXNG
- **Auto-hide**: Hides when everything is working correctly
- **Real-time Updates**: Subscribes to status changes

**Location**: Added to `Sidebar.tsx` above the Settings menu

### 6. Build Configuration (`package.json`)

Updated electron-builder config to include SearXNG files:

```json
"extraResources": [
  {
    "from": "searxng",
    "to": "searxng",
    "filter": [
      "**/*",
      "!searxng-data/**",
      "!redis-data/**"
    ]
  }
]
```

This ensures the `searxng/` directory is bundled with the app.

### 7. Preload & Type Definitions

- **Preload** (`electron/preload.ts`): Exposes SearXNG API to renderer
- **Type Definitions** (`src/electron.d.ts`): TypeScript types for SearXNG API

## How It Works

### Startup Flow

1. **App Launches** → `main.ts` calls `searxngService.initialize()`
2. **Check Docker** → Service checks if Docker is available
3. **Check SearXNG** → Service checks if SearXNG is already running
4. **Auto-start** → If Docker is available but SearXNG isn't running, starts it
5. **Status Updates** → Service broadcasts status to UI
6. **UI Display** → `SearXNGStatus` component shows status or hides if working

### Agent Creation Flow

1. **User sends message** → AI service is called
2. **Check SearXNG** → `createLangChainAgent()` checks `searxngService.isWebSearchAvailable()`
3. **Conditional Tools**:
   - If available: Includes `websearchTool` in agent
   - If unavailable: Excludes `websearchTool`, updates system prompt
4. **Agent responds** → Uses available tools

### Status States

- `checking` - Initial check in progress
- `available` - Docker is available
- `unavailable` - Docker is not installed/running
- `starting` - SearXNG containers are starting
- `running` - SearXNG is running and responding
- `error` - Something went wrong

## User Experience

### Scenario 1: Docker Installed, SearXNG Works

1. User opens app
2. SearXNG starts automatically (if not already running)
3. Status component shows briefly, then hides
4. Web search works seamlessly

### Scenario 2: Docker Not Installed

1. User opens app
2. Service detects Docker is missing
3. Status component shows: "Docker is not installed or not running"
4. Shows link to install Docker Desktop
5. Web search tool is excluded from agent
6. AI knows it can't search the web

### Scenario 3: Docker Installed but SearXNG Fails

1. User opens app
2. Service detects Docker but SearXNG fails to start
3. Status component shows error with "Start SearXNG" button
4. User can click button to retry
5. Web search tool is excluded until fixed

## File Structure

```
open_chatbot_ui/
├── electron/
│   ├── services/
│   │   └── searxngService.ts      # SearXNG management service
│   ├── ipc/
│   │   └── searxngHandlers.ts     # IPC handlers
│   ├── aiService.ts               # Updated to conditionally include tool
│   └── main.ts                    # Auto-initialization
├── src/
│   ├── components/
│   │   ├── SearXNGStatus.tsx      # UI status component
│   │   └── Sidebar.tsx            # Updated to include status
│   └── electron.d.ts              # Updated type definitions
├── searxng/                       # Bundled with app
│   ├── docker-compose.yml
│   ├── searxng/
│   │   └── settings.yml
│   └── setup.sh
└── package.json                   # Updated build config
```

## Testing

### Development

1. Run `npm run electron:dev`
2. Check console for SearXNG initialization logs
3. Check sidebar for status component
4. Try a web search query

### Production Build

1. Run `npm run build:app`
2. Install the built app
3. Open the app
4. Verify SearXNG starts automatically (if Docker is installed)
5. Test web search functionality

## Troubleshooting

### SearXNG doesn't start automatically

- Check Docker is running: `docker ps`
- Check logs: `npm run searxng:logs` (in dev) or check console
- Verify `searxng/` directory exists in app resources

### Status shows "Docker not installed" but Docker is running

- Restart the app
- Check Docker Desktop is actually running (not just installed)
- Verify Docker CLI is in PATH

### Web search still doesn't work

- Check SearXNG status in sidebar
- Verify SearXNG is accessible: http://localhost:8888
- Check agent is including the tool (check console logs)

## Future Enhancements

Possible improvements:

1. **Auto-install Docker**: Guide users through Docker installation
2. **Status in Settings**: Move status to settings menu
3. **Manual configuration**: Allow users to configure SearXNG URL
4. **Health checks**: More robust health checking
5. **Retry logic**: Automatic retry on failure
6. **Notifications**: Toast notifications for status changes

## Summary

The implementation provides a complete standalone solution:

✅ **Bundled with app** - SearXNG files included in build
✅ **Auto-detection** - Checks Docker on startup
✅ **Auto-start** - Starts SearXNG if available
✅ **Graceful fallback** - Works without Docker, just no web search
✅ **UI feedback** - Clear status and installation guidance
✅ **Real-time updates** - Status changes reflected immediately
✅ **Works in compiled app** - Same behavior in dev and production

The app is now truly standalone - users just need Docker installed (which is a one-time setup), and everything else happens automatically!

