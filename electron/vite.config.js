import { defineConfig } from 'vite';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
var __dirname = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig({
    build: {
        target: 'node18',
        outDir: '../dist-electron',
        emptyOutDir: true,
        rollupOptions: {
            input: {
                main: resolve(__dirname, 'main.ts'),
                preload: resolve(__dirname, 'preload.ts')
            },
            output: {
                entryFileNames: '[name].js',
                format: 'es'
            },
            external: [
                'electron',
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
                'process'
            ]
        }
    }
});
