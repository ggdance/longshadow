import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({ plugins: [viteSingleFile()], build: { chunkSizeWarningLimit: 3000, assetsInlineLimit: 1e8 } })
