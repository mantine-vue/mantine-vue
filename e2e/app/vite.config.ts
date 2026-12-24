import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const source = (name: string) =>
  fileURLToPath(new URL(`../../packages/@mantine-vue/${name}/src`, import.meta.url))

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
    },
  },
  server: { port: 4199, strictPort: true },
})
