import { createSSRApp, h, type VNodeChild } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { MantineProvider } from '../core/MantineProvider'

/** Server-renders `ui` inside MantineProvider (default env) and returns the HTML string. */
export function renderToHtml(ui: () => VNodeChild): Promise<string> {
  return renderToString(createSSRApp({ render: () => h(MantineProvider, null, ui) }))
}
