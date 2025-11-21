# SearXNG Integration - Complete Guide

## Overview

This document explains the SearXNG integration that has been added to Open Chatbot UI. SearXNG replaces the mocked web search functionality with real, privacy-respecting web search results.

## What is SearXNG?

**SearXNG** is a free, open-source metasearch engine that:
- Aggregates results from multiple search engines (Google, Bing, DuckDuckGo, Startpage, Qwant, etc.)
- **Respects your privacy** - doesn't track users or store personal information
- **No ads** - provides clean search results
- **Self-hostable** - runs entirely on your machine
- **Open source** - you can inspect and modify the code

## Architecture

Here's how SearXNG integrates with your app:

```
┌─────────────────────────────────────────┐
│      Open Chatbot UI (Electron App)     │
│                                          │
│  User asks: "What's the weather today?" │
└──────────────┬──────────────────────────┘
               │
               │ AI decides to use web_search tool
               ▼
┌─────────────────────────────────────────┐
│   websearchTool.ts (in main process)    │
│   - Receives search query                │
│   - Makes HTTP request to SearXNG        │
└──────────────┬──────────────────────────┘
               │
               │ HTTP GET request
               │ http://localhost:8888/search?q=...
               ▼
┌─────────────────────────────────────────┐
│      SearXNG (Docker Container)         │
│      Running on localhost:8888          │
│                                          │
│  - Receives search query                │
│  - Queries multiple search engines       │
│  - Aggregates results                    │
│  - Returns JSON response                 │
└──────────────┬──────────────────────────┘
               │
               │ JSON response with results
               ▼
┌─────────────────────────────────────────┐
│   websearchTool.ts                      │
│   - Formats results for AI              │
│   - Returns formatted string             │
└──────────────┬──────────────────────────┘
               │
               │ Formatted search results
               ▼
┌─────────────────────────────────────────┐
│      AI Model (Ollama)                   │
│      Uses results to answer user         │
└─────────────────────────────────────────┘
```

## Files Created/Modified

### New Files

1. **`searxng/docker-compose.yml`**
   - Docker Compose configuration for SearXNG and Redis
   - Defines services, ports, volumes, and networking

2. **`searxng/searxng/settings.yml`**
   - SearXNG configuration file
   - Sets base URL, secret key, and search settings

3. **`searxng/setup.sh`**
   - Automated setup script
   - Checks Docker installation
   - Generates secret key
   - Pulls Docker images

4. **`searxng/README.md`**
   - Comprehensive documentation for SearXNG setup
   - Troubleshooting guide
   - Configuration details

5. **`searxng/.gitignore`**
   - Ignores data directories (searxng-data, redis-data)

### Modified Files

1. **`electron/ai_tools/websearchTool.ts`**
   - **Before**: Returned mock search results
   - **After**: Makes real HTTP requests to SearXNG API
   - Includes error handling and connection checks
   - Formats results for the AI model

2. **`package.json`**
   - Added npm scripts for managing SearXNG:
     - `searxng:setup` - Initial setup
     - `searxng:start` - Start containers
     - `searxng:stop` - Stop containers
     - `searxng:logs` - View logs
     - `searxng:status` - Check status

3. **`README.md`**
   - Added web search feature to features list
   - Added SearXNG setup instructions

## How to Use

### First Time Setup

1. **Install Docker** (if not already installed):
   - Download from: https://www.docker.com/get-started
   - Make sure Docker Desktop is running

2. **Run the setup script**:
   ```bash
   npm run searxng:setup
   ```
   
   This will:
   - Check Docker installation
   - Create necessary directories
   - Generate a secure secret key
   - Pull Docker images

3. **Start SearXNG**:
   ```bash
   npm run searxng:start
   ```

4. **Verify it's working**:
   - Open http://localhost:8888 in your browser
   - You should see the SearXNG search interface
   - Try a test search

### Daily Use

1. **Start SearXNG** (if not already running):
   ```bash
   npm run searxng:start
   ```

2. **Start your Electron app**:
   ```bash
   npm run electron:dev
   ```

3. **Use web search in conversations**:
   - Ask questions that require current information
   - Example: "What's the latest news about AI?"
   - The AI will automatically use the web_search tool

### Managing SearXNG

- **View logs**: `npm run searxng:logs`
- **Check status**: `npm run searxng:status`
- **Stop SearXNG**: `npm run searxng:stop`

## Technical Details

### SearXNG API

The web search tool uses SearXNG's JSON API:

**Request**:
```
GET http://localhost:8888/search?q=YOUR_QUERY&format=json
```

**Response Format**:
```json
{
  "query": "search query",
  "number_of_results": 10,
  "results": [
    {
      "title": "Result Title",
      "url": "https://example.com",
      "content": "Result snippet...",
      "engine": "google"
    }
  ],
  "answers": ["Direct answer if available"],
  "suggestions": ["Related searches"]
}
```

### Error Handling

The web search tool includes comprehensive error handling:

1. **Connection Errors**: If SearXNG is not running, returns a helpful error message
2. **Timeout**: 10-second timeout to prevent hanging
3. **HTTP Errors**: Handles non-200 status codes
4. **Empty Results**: Handles cases where no results are found

### Port Configuration

- **SearXNG runs on**: `localhost:8888`
- **Container port**: `8080` (mapped to host port `8888`)
- **Redis**: Internal network only (not exposed)

You can change the port by modifying `docker-compose.yml` and updating `SEARXNG_BASE_URL` in the environment variables.

## Working in Compiled Electron App

The integration works seamlessly in the compiled Electron app because:

1. **Network Communication**: SearXNG runs as a separate Docker container, so it works the same in dev and production
2. **Localhost Connection**: The app connects to `localhost:8888`, which works in both environments
3. **No Code Changes**: The same code works in both dev and compiled versions

**Important**: Users need to have SearXNG running before using the compiled app. You may want to:
- Include instructions in your app's documentation
- Add a check in the app to verify SearXNG is running
- Provide a way to start SearXNG from within the app (future enhancement)

## Privacy & Security

### Privacy Benefits

- **No Tracking**: SearXNG doesn't track your searches
- **No Personalization**: Results aren't personalized based on your history
- **Local**: Everything runs on your machine
- **Open Source**: You can verify the code

### Security Considerations

**Current Setup (Development)**:
- No authentication required
- Rate limiting disabled
- Accessible only on localhost

**For Production** (if deploying):
- Enable authentication
- Enable rate limiting
- Use HTTPS
- Restrict network access

## Troubleshooting

### SearXNG won't start

1. **Check Docker is running**:
   ```bash
   docker ps
   ```

2. **Check port 8888 is free**:
   ```bash
   lsof -i :8888  # macOS/Linux
   ```

3. **View logs**:
   ```bash
   npm run searxng:logs
   ```

### App can't connect to SearXNG

1. **Verify SearXNG is running**:
   ```bash
   npm run searxng:status
   ```

2. **Test in browser**:
   - Open http://localhost:8888
   - If it doesn't load, SearXNG isn't running

3. **Check the error message**:
   - The web search tool will show a helpful error if it can't connect

### No search results

1. **Check engine status**:
   - Visit http://localhost:8888/preferences
   - See which engines are enabled

2. **View logs**:
   ```bash
   npm run searxng:logs
   ```
   - Look for errors from specific engines

3. **Rate limiting**:
   - Some engines may rate limit requests
   - Wait a few minutes and try again

## Future Enhancements

Possible improvements:

1. **Auto-start SearXNG**: Automatically start SearXNG when the app launches
2. **Status indicator**: Show SearXNG status in the UI
3. **Configuration UI**: Allow users to configure SearXNG from the app
4. **Multiple instances**: Support for multiple SearXNG instances
5. **Custom engines**: Allow users to configure which search engines to use

## Resources

- **SearXNG Official Docs**: https://docs.searxng.org/
- **SearXNG Docker Repository**: https://github.com/searxng/searxng-docker
- **SearXNG GitHub**: https://github.com/searxng/searxng

## Summary

You now have a fully functional web search integration using SearXNG:

✅ **SearXNG setup** - Docker Compose configuration ready to use
✅ **Real web search** - No more mocked results
✅ **Privacy-respecting** - No tracking, all local
✅ **Easy management** - npm scripts for common tasks
✅ **Comprehensive docs** - Everything explained
✅ **Error handling** - Graceful fallbacks
✅ **Works in compiled app** - Same behavior in dev and production

The integration is complete and ready to use! Just run `npm run searxng:setup` and `npm run searxng:start` to get started.

