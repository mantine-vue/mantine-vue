import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { useMutationObserver } from './use-mutation-observer'

describe('@mantine-vue/hooks/use-mutation-observer', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders on the server, where Element is not defined', async () => {
    // Tests run in jsdom; remove the DOM global the immediate watcher checks against.
    vi.stubGlobal('Element', undefined)

    const Component = defineComponent({
      setup() {
        const target = useMutationObserver(() => {}, { childList: true })
        return () => h('div', { ref: target }, 'content')
      },
    })

    expect(await renderToString(h(Component))).toBe('<div>content</div>')
  })
})
