# SearXNG Setup for Open Chatbot UI

This directory contains the configuration and setup files for SearXNG, a privacy-respecting metasearch engine that powers the web search functionality in Open Chatbot UI.

## What is SearXNG?

SearXNG is a free internet metasearch engine that aggregates results from multiple search services. It:
- **Respects Privacy**: Doesn't track users or store personal information
- **No Ads**: Provides clean search results without advertisements
- **Open Source**: Fully open-source and self-hostable
- **Multiple Engines**: Aggregates results from Google, Bing, DuckDuckGo, and more

## Quick Start

### Prerequisites

1. **Docker** - Make sure Docker is installed and running
   - Download from: https://www.docker.com/get-started
   - Verify installation: `docker --version`

2. **Docker Compose** - Usually included with Docker Desktop
   - Verify: `docker compose version` or `docker-compose version`

### Setup Steps

1. **Run the setup script** (first time only):
   ```bash
   npm run searxng:setup
   ```
   
   This script will:
   - Check Docker installation
   - Create necessary directories
   - Generate a secure secret key
   - Pull the latest SearXNG Docker images

2. **Start SearXNG**:
   ```bash
   npm run searxng:start
   ```
   
   Or manually:
   ```bash
   cd searxng
   docker compose up -d
   ```

3. **Verify it's running**:
   ```bash
   npm run searxng:status
   ```
   
   You should see containers named `searxng` and `searxng-redis` running.

4. **Test the search**:
   - Open your browser and go to: http://localhost:8888
   - Try a search query to verify everything works

## Available Commands

The following npm scripts are available for managing SearXNG:

- `npm run searxng:setup` - Initial setup (run once)
- `npm run searxng:start` - Start SearXNG containers
- `npm run searxng:stop` - Stop SearXNG containers
- `npm run searxng:logs` - View container logs (follow mode)
- `npm run searxng:status` - Check container status

## Configuration

### Settings File

The main configuration file is located at `searxng/searxng/settings.yml`. Key settings:

- **Port**: SearXNG runs on port 8888 (mapped from container port 8080)
- **Base URL**: `http://localhost:8888/`
- **Formats**: JSON and HTML are enabled for API access
- **Limiter**: Disabled for local development
- **Engines**: Configured to use Google, Bing, DuckDuckGo, Startpage, and Qwant

### Customizing Configuration

To modify SearXNG settings:

1. Edit `searxng/searxng/settings.yml`
2. Restart the containers:
   ```bash
   npm run searxng:stop
   npm run searxng:start
   ```

## How It Works

### Architecture

```
┌─────────────────┐
│  Electron App   │
│  (Main Process) │
└────────┬────────┘
         │ HTTP Request
         │ (localhost:8888)
         ▼
┌─────────────────┐
│    SearXNG      │
│   (Container)   │
└────────┬────────┘
         │ Queries
         ▼
┌─────────────────┐
│  Search Engines │
│ (Google, Bing,  │
│  DuckDuckGo...) │
└─────────────────┘
```

### Integration with Open Chatbot UI

1. When the AI needs to search the web, it calls the `web_search` tool
2. The tool sends an HTTP request to `http://localhost:8888/search?q=QUERY&format=json`
3. SearXNG aggregates results from multiple search engines
4. Results are returned as JSON and formatted for the AI
5. The AI uses these results to answer the user's question

### API Usage

The web search tool uses SearXNG's JSON API:

```typescript
GET http://localhost:8888/search?q=YOUR_QUERY&format=json
```

Response format:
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

## Troubleshooting

### SearXNG won't start

1. **Check Docker is running**:
   ```bash
   docker ps
   ```

2. **Check port availability**:
   - Port 8888 must be free
   - Check if something else is using it: `lsof -i :8888` (macOS/Linux)

3. **View logs**:
   ```bash
   npm run searxng:logs
   ```

### Cannot connect to SearXNG from the app

1. **Verify SearXNG is running**:
   ```bash
   npm run searxng:status
   ```

2. **Test in browser**:
   - Open http://localhost:8888
   - If it doesn't load, SearXNG isn't running

3. **Check firewall settings**:
   - Make sure localhost connections aren't blocked

### Search results are empty

1. **Check engine status**:
   - Visit http://localhost:8888/preferences
   - Check which engines are enabled

2. **View SearXNG logs**:
   ```bash
   npm run searxng:logs
   ```
   - Look for errors from specific engines

3. **Rate limiting**:
   - Some engines may rate limit requests
   - Wait a few minutes and try again

## Data Storage

SearXNG stores data in two directories (ignored by git):

- `searxng-data/` - Cache and temporary files
- `redis-data/` - Redis database files

These directories are created automatically and can be safely deleted to reset SearXNG to a fresh state.

## Security Considerations

### For Development

The current setup is configured for local development:
- No authentication required
- Rate limiting disabled
- Accessible only on localhost

### For Production

If deploying to production, consider:

1. **Enable authentication** in `settings.yml`
2. **Enable rate limiting** to prevent abuse
3. **Use HTTPS** with a reverse proxy (like Caddy or Nginx)
4. **Restrict network access** to only allow connections from your app
5. **Regular updates** - Keep SearXNG updated for security patches

## Updating SearXNG

To update to the latest version:

```bash
cd searxng
docker compose pull
docker compose up -d
```

## Stopping SearXNG

To stop SearXNG:

```bash
npm run searxng:stop
```

Or manually:
```bash
cd searxng
docker compose down
```

## Removing SearXNG

To completely remove SearXNG and all data:

```bash
cd searxng
docker compose down -v  # -v removes volumes
rm -rf searxng-data redis-data
```

## Additional Resources

- **SearXNG Official Docs**: https://docs.searxng.org/
- **SearXNG Docker Repository**: https://github.com/searxng/searxng-docker
- **SearXNG GitHub**: https://github.com/searxng/searxng

## Support

If you encounter issues:

1. Check the logs: `npm run searxng:logs`
2. Verify Docker is running: `docker ps`
3. Check the SearXNG web interface: http://localhost:8888
4. Review the configuration: `searxng/searxng/settings.yml`

