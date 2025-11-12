# Setup Guide

## Prerequisites

- **Node.js**: Version 18 or higher
- **npm**: Comes with Node.js
- **Git**: For version control (optional)

## Installation

1. **Install Dependencies**

   ```bash
   npm install
   ```

   This will install all required dependencies including:
   - Electron
   - React
   - TypeScript
   - Vite
   - And other development tools

## Development

### Running the App in Development Mode

```bash
npm run electron:dev
```

This command will:
1. Start the Vite dev server for React (on port 5173)
2. Wait for the server to be ready
3. Launch Electron with the app

The app will automatically reload when you make changes to the React code.

### Development Tips

- **Hot Reload**: React components will hot-reload automatically
- **DevTools**: Electron DevTools open automatically in development
- **Console**: Check both browser console and Electron main process console

## Building

### Build for Development Testing

```bash
npm run build
```

This creates:
- `dist/` - Built React application
- `dist-electron/` - Built Electron main process

### Build Distribution Package

```bash
npm run build:app
```

This will:
1. Build the application
2. Package it with electron-builder
3. Create distributables in `release/` directory

Platform-specific packages will be created:
- **macOS**: `.dmg` or `.zip`
- **Windows**: `.exe` installer
- **Linux**: `.AppImage`

## Project Structure Overview

```
open_chatbot_ui/
├── electron/          # Electron main process
├── src/               # React application
├── dist/              # Built React app (generated)
├── dist-electron/     # Built Electron (generated)
└── release/         # Distribution packages (generated)
```

## Troubleshooting

### Port Already in Use

If port 5173 is already in use:
1. Change the port in `vite.config.ts`
2. Or kill the process using the port

### Electron Not Starting

1. Make sure all dependencies are installed: `npm install`
2. Check Node.js version: `node --version` (should be 18+)
3. Try deleting `node_modules` and reinstalling

### Build Errors

1. Make sure TypeScript compiles: `npx tsc --noEmit`
2. Check for linting errors
3. Ensure all dependencies are installed

## Next Steps

1. **Configure AI Service**: Update `src/services/aiService.ts` to connect to your local AI model
2. **Customize UI**: Modify components in `src/components/`
3. **Add Features**: Follow the architecture in `ARCHITECTURE.md`

## AI Integration

Currently, the app uses mock responses. To connect to a real AI:

1. **Ollama** (Recommended):
   - Install Ollama: https://ollama.ai
   - Update `generateAIResponse` in `src/services/aiService.ts`
   - Example code is commented in the file

2. **LM Studio**:
   - Install LM Studio
   - Configure API endpoint
   - Update `aiService.ts` accordingly

3. **Custom API**:
   - Implement your API client in `aiService.ts`
   - Follow the existing function signature

## Data Location

Conversations are stored in:
- **macOS**: `~/Library/Application Support/open-chatbot-ui/conversations/`
- **Windows**: `%APPDATA%/open-chatbot-ui/conversations/`
- **Linux**: `~/.config/open-chatbot-ui/conversations/`

Each conversation is a JSON file named `{conversationId}.json`.

