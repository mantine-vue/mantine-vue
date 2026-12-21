import { createWebHistory } from 'vue-router'
import { createDocsApp } from './create-docs-app'
import { createDocsRouter } from './router'

// Mantine global styles (baseline, css variables, default theme variables).
// Feature packages (tiptap, code-highlight, dropzone, carousel, etc.) ship their
// styles as CSS Modules imported directly by each component, so no separate
// package-level styles.css import is needed here in dev.
import '@mantine-vue/core/styles.css'
import '@mantine-vue/charts/styles.css'
import '@mantine-vue/contextmenu/styles.css'
import './styles.css'

const router = createDocsRouter(createWebHistory())
const app = createDocsApp(router)

// Pages are pre-rendered at build time (see scripts/seo-snapshots-plugin.ts). Wait for the
// page chunk before mounting, so the app replaces the pre-rendered HTML in a single frame.
router.isReady().finally(() => app.mount('#app'))
