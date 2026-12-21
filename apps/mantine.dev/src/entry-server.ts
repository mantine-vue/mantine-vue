import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory } from 'vue-router'
import { createDocsApp } from './create-docs-app'
import { createDocsRouter } from './router'

/**
 * Renders a page to HTML at build time. The result is injected into the page's static
 * HTML file, so search engines and link previews see the content without running
 * JavaScript. The browser app replaces it on mount.
 */
export async function render(url: string) {
  const router = createDocsRouter(createMemoryHistory())
  const app = createDocsApp(router)

  await router.push(url)
  await router.isReady()

  return renderToString(app)
}
