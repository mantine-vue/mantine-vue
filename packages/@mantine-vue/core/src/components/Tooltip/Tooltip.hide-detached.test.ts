import { beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { flush, render, type Renderable } from '@mantine-vue-tests/core'
import { Tooltip } from './Tooltip'

const mocks = vi.hoisted(() => ({ referenceHidden: false }))

vi.mock('@floating-ui/vue', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@floating-ui/vue')>()
  return {
    ...actual,
    hide: () => ({
      name: 'hide',
      fn: () => ({ data: { referenceHidden: mocks.referenceHidden } }),
    }),
  }
})

async function renderTooltip(ui: Renderable, env: 'default' | 'test' = 'default') {
  const result = render(ui, undefined, { env })
  // floating-ui computes the position (and the `hide` middleware data) asynchronously
  await new Promise((resolve) => setTimeout(resolve, 0))
  await flush()
  return result
}

function getTooltipElement(container: HTMLElement) {
  return (container.querySelector<HTMLElement>('[role="tooltip"]') ??
    document.querySelector<HTMLElement>('[role="tooltip"]'))!
}

const sharedProps = {
  label: 'test-tooltip',
  opened: true,
  withinPortal: false,
  transitionProps: { duration: 0 },
} as const

const target = () => h('button', { type: 'button' }, 'target')

describe('@mantine-vue/core/Tooltip hideDetached', () => {
  beforeEach(() => {
    mocks.referenceHidden = false
  })

  it('hides the tooltip when the target is detached (children path, enabled by default)', async () => {
    mocks.referenceHidden = true
    const { container } = await renderTooltip(() => h(Tooltip, sharedProps, target))

    expect(getTooltipElement(container).style.display).toBe('none')
  })

  it('does not hide the tooltip when the target is visible (children path)', async () => {
    const { container } = await renderTooltip(() => h(Tooltip, sharedProps, target))

    expect(getTooltipElement(container).style.display).not.toBe('none')
  })

  it('does not hide the tooltip when hideDetached is false (children path)', async () => {
    mocks.referenceHidden = true
    const { container } = await renderTooltip(() =>
      h(Tooltip, { ...sharedProps, hideDetached: false }, target),
    )

    expect(getTooltipElement(container).style.display).not.toBe('none')
  })

  it('hides the tooltip when the target is detached (target prop path, enabled by default)', async () => {
    mocks.referenceHidden = true
    const { container } = await renderTooltip(() => [
      h('button', { type: 'button', id: 'tooltip-target' }, 'target'),
      h(Tooltip, { ...sharedProps, target: '#tooltip-target' }),
    ])

    expect(getTooltipElement(container).style.display).toBe('none')
  })

  it('does not hide the tooltip when hideDetached is false (target prop path)', async () => {
    mocks.referenceHidden = true
    const { container } = await renderTooltip(() => [
      h('button', { type: 'button', id: 'tooltip-target' }, 'target'),
      h(Tooltip, { ...sharedProps, target: '#tooltip-target', hideDetached: false }),
    ])

    expect(getTooltipElement(container).style.display).not.toBe('none')
  })

  it('is disabled when env is set to test', async () => {
    mocks.referenceHidden = true
    const { container } = await renderTooltip(() => h(Tooltip, sharedProps, target), 'test')

    expect(getTooltipElement(container).style.display).not.toBe('none')
  })
})
