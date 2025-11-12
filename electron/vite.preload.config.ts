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
    emptyOutDir: false, // Don't empty, we're building alongside main
    lib: {
      entry: resolve(__dirname, 'preload.ts'),
      formats: ['cjs'],
      fileName: () => 'preload.js'
    },
    rollupOptions: {
      external: ['electron'],
      output: {
        format: 'cjs'
      }
    }
  }
})

