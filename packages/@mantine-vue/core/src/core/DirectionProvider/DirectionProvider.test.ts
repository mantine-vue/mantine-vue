import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { flush, render } from '@mantine-vue-tests/core'
import { DirectionProvider, useDirection } from './DirectionProvider'

let direction: ReturnType<typeof useDirection>

const Consumer = defineComponent({
  setup() {
    direction = useDirection()
    return () => h('span', { 'data-testid': 'dir' }, direction.dir.value)
  },
})

const renderProvider = async (props: Record<string, unknown> = {}) => {
  const result = render(() => h(DirectionProvider, props, () => h(Consumer)))
  await flush()
  return result
}

const renderedDirection = (container: HTMLElement) =>
  container.querySelector('[data-testid="dir"]')!.textContent

describe('@mantine-vue/core/DirectionProvider', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('dir')
  })

  it('provides ltr direction by default', async () => {
    const { container } = await renderProvider()
    expect(renderedDirection(container)).toBe('ltr')
  })

  it('supports initialDirection', async () => {
    const { container } = await renderProvider({ initialDirection: 'rtl' })
    expect(renderedDirection(container)).toBe('rtl')
  })

  it('detects direction from the html element on mount', async () => {
    document.documentElement.setAttribute('dir', 'rtl')
    const { container } = await renderProvider({ initialDirection: 'ltr' })
    expect(renderedDirection(container)).toBe('rtl')
  })

  it('follows changes of the html element dir attribute', async () => {
    const { container } = await renderProvider()
    document.documentElement.setAttribute('dir', 'rtl')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await flush()
    expect(renderedDirection(container)).toBe('rtl')
  })

  it('ignores the html element dir attribute when detectDirection is false', async () => {
    document.documentElement.setAttribute('dir', 'ltr')
    const { container } = await renderProvider({ initialDirection: 'rtl', detectDirection: false })
    expect(renderedDirection(container)).toBe('rtl')

    document.documentElement.setAttribute('dir', 'ltr')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await flush()
    expect(renderedDirection(container)).toBe('rtl')
  })

  it('updates direction and the html element with setDirection and toggleDirection', async () => {
    const { container } = await renderProvider()

    direction.setDirection('rtl')
    await flush()
    expect(renderedDirection(container)).toBe('rtl')
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')

    direction.toggleDirection()
    await flush()
    expect(renderedDirection(container)).toBe('ltr')
    expect(document.documentElement.getAttribute('dir')).toBe('ltr')
  })
})
