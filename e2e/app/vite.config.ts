import { createRequire } from 'node:module'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const source = (name: string) =>
  fileURLToPath(new URL(`../../packages/@mantine-vue/${name}/src`, import.meta.url))

/** Peer dependencies of the viewer, which only its package declares. */
const { resolve } = createRequire(
  new URL('../../packages/@mantine-vue/pdf-viewer/package.json', import.meta.url),
)

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [vue()],
  resolve: {
    alias: {
      '@mantine-vue/utils': source('utils'),
      '@mantine-vue/hooks': source('hooks'),
      '@mantine-vue/core': source('core'),
      '@mantine-vue/dates': source('dates'),
      '@mantine-vue/gantt': source('gantt'),
      '@mantine-vue/kanban': source('kanban'),
      '@mantine-vue/pdf-viewer': source('pdf-viewer'),
      'pdfjs-worker?url': `${resolve('pdfjs-dist/build/pdf.worker.min.mjs')}?url`,
      'pdfium-wasm?url': `${resolve('@embedpdf/pdfium/pdfium.wasm')}?url`,
      // Optional peers of LibPDF, which Vite does not recognize as optional with Yarn PnP.
      '@google-cloud/kms': fileURLToPath(new URL('./empty.ts', import.meta.url)),
      '@google-cloud/secret-manager': fileURLToPath(new URL('./empty.ts', import.meta.url)),
      '@embedpdf/pdfium': resolve('@embedpdf/pdfium').replace(/\.cjs$/, '.js'),
    },
  },
  optimizeDeps: { exclude: ['pdfjs-worker?url', 'pdfium-wasm?url'] },
  server: { port: 4199, strictPort: true },
})
