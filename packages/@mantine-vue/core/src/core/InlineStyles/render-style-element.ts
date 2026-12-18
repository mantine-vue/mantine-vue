import { h, inject, ssrContextKey } from 'vue'

/**
 * Returns a renderer for `<style>` elements. Must be called in `setup`. In the browser the CSS
 * is the element's text, so no `innerHTML` is assigned (Trusted Types policies reject that).
 * The server renderer escapes text children, which would break quotes and `>` in CSS, so
 * server rendering keeps writing the CSS raw – the parsed text matches on hydration.
 */
export function useStyleElementRenderer() {
  const isServerRender = inject(ssrContextKey, null) !== null

  return (attributes: Record<string, any>, css: string) =>
    isServerRender ? h('style', { ...attributes, innerHTML: css }) : h('style', attributes, css)
}
