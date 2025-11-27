import { defineConfig } from 'vite'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const rootDir = resolve(__dirname, '..')

export default defineConfig({
  root: rootDir,
  build: {
    target: 'node18',
    outDir: resolve(rootDir, 'dist-electron'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'main.ts')
      },
      output: {
        entryFileNames: '[name].js',
        format: 'es'
      },
      external: [
        'electron',
        'sql.js',
        'fs',
        'fs/promises',
        'path',
        'url',
        'os',
        'crypto',
        'stream',
        'util',
        'events',
        'buffer',
        'process',
        'child_process',
        // Node.js built-in modules with node: prefix
        'node:stream',
        'node:process',
        'node:child_process',
        'node:fs',
        'node:path',
        'node:crypto',
        'node:util',
        'node:events',
        'node:buffer',
        'node:os',
        'node:url',
        // LangChain packages - use as external dependencies
        'langchain',
        '@langchain/core',
        '@langchain/ollama',
        '@langchain/langgraph',
        '@langchain/langgraph-checkpoint',
        '@langchain/mcp-adapters',
        'zod',
        'uuid',
        'langsmith',
        // MCP packages - use as external dependencies
        '@modelcontextprotocol/sdk',
        'cross-spawn',
        // Audio processing packages
        'smart-whisper',
        'node-wav',
        // Web scraping packages - use as external dependencies
        'jsdom',
        'turndown',
        '@mozilla/readability',
        // jsdom dependencies that need to be externalized
        'parse5',
        'cssstyle',
        'nwsapi',
        'whatwg-url',
        'whatwg-encoding',
        'html-encoding-sniffer',
        'data-urls',
        'abab',
        'acorn',
        'acorn-globals',
        'escodegen',
        'cssom',
        'nth-check',
        'domexception',
        'webidl-conversions',
        'symbol-tree',
        'tr46',
        'ws',
        'http',
        'https',
        'net',
        'tls',
        'zlib',
        'vm'
      ]
    }
  }
})
