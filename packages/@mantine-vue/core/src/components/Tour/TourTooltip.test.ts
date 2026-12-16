import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import {
  createContextContainer,
  flush,
  getByRole,
  queryAllByRole,
  render,
  type Renderable,
} from '@mantine-vue-tests/core'
import { Tour, TourTooltip } from './Tour'

const TestContainer = createContextContainer(TourTooltip, Tour.Root, {
  active: true,
  stepsCount: 1,
})

const defaultProps = { mounted: true }
const content = () => 'Tooltip content'

async function wait(ms = 0) {
  await new Promise((resolve) => setTimeout(resolve, ms))
  await flush()
}

async function renderWithAct(ui: Renderable) {
  const result = render(ui)
  await wait()
  return result
}

describe('@mantine-vue/core/TourTooltip', () => {
  it('has correct component name', () => {
    expect((TourTooltip as any).name).toBe('TourTooltip')
  })

  it('forwards rootRef to the rendered element', async () => {
    const rootRef = ref<HTMLElement | null>(null)
    await renderWithAct(() =>
      h(Tour.Root, { active: true, stepsCount: 1 }, () =>
        h(TourTooltip, { ...defaultProps, rootRef }, content),
      ),
    )
    expect(rootRef.value).toBe(getByRole('dialog'))
  })

  it('renders as a dialog labelled with the step counter when there is no title', async () => {
    await renderWithAct(() => h(TestContainer, defaultProps, content))
    expect(getByRole('dialog', { name: '1 of 1' })).toBeTruthy()
  })

  it('is labelled by Tour.Title and described by Tour.Body when they are rendered', async () => {
    await renderWithAct(() =>
      h(TestContainer, defaultProps, () => [
        h(Tour.Title, null, () => 'Title text'),
        h(Tour.Body, null, () => 'Body text'),
      ]),
    )
    const dialog = getByRole('dialog', { name: 'Title text' })
    expect(document.getElementById(dialog.getAttribute('aria-describedby')!)?.textContent).toBe(
      'Body text',
    )
  })

  it('sets data-centered when targetElement is not provided', async () => {
    await renderWithAct(() => h(TestContainer, defaultProps, content))
    expect(getByRole('dialog').hasAttribute('data-centered')).toBe(true)
  })

  it('keeps the tooltip inside the viewport when the target has no room on any side', async () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
    const target = document.createElement('div')
    document.body.appendChild(target)
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      left: 0,
      width: 1000,
      height: 800,
      right: 1000,
      bottom: 800,
      x: 0,
      y: 0,
      toJSON: () => {},
    } as DOMRect)

    await renderWithAct(() => h(TestContainer, { ...defaultProps, targetElement: target }, content))
    await wait(20)

    const { transform } = getByRole('dialog').style
    const top = Number(transform.match(/translate\(-?[\d.]+px, (-?[\d.]+)px\)/)?.[1])
    expect(top).toBeGreaterThanOrEqual(8)
    expect(top).toBeLessThanOrEqual(792)

    target.remove()
    vi.restoreAllMocks()
  })

  it('renders nothing when mounted is false', async () => {
    await renderWithAct(() => h(TestContainer, { ...defaultProps, mounted: false }, content))
    expect(queryAllByRole('dialog')).toHaveLength(0)
  })

  it('applies style and styles.tooltip to the dialog element', async () => {
    await renderWithAct(() =>
      h(
        TestContainer,
        {
          ...defaultProps,
          style: { maxWidth: '111px' },
          styles: { tooltip: { color: 'red' } },
          class: 'custom-tooltip',
        },
        content,
      ),
    )
    const dialog = getByRole('dialog')
    expect(dialog.style.maxWidth).toBe('111px')
    expect(dialog.style.color).toBe('red')
    expect(dialog.classList.contains('custom-tooltip')).toBe(true)
    expect(dialog.classList.contains('mantine-Tour-tooltip')).toBe(true)
  })

  it('is labelled by a Tour.Title with a custom id', async () => {
    await renderWithAct(() =>
      h(TestContainer, defaultProps, () => [
        h(Tour.Title, { id: 'custom-title' }, () => 'Custom title'),
        h(Tour.Body, { id: 'custom-body' }, () => 'Custom body'),
      ]),
    )
    const dialog = getByRole('dialog', { name: 'Custom title' })
    expect(dialog.getAttribute('aria-labelledby')).toBe('custom-title')
    expect(dialog.getAttribute('aria-describedby')).toBe('custom-body')
    expect(document.getElementById('custom-body')?.textContent).toBe('Custom body')
  })
})
