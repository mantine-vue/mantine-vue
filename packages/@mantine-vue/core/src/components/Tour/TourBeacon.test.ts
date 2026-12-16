import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import {
  createContextContainer,
  flush,
  getByRole,
  queryAllByRole,
  render,
  userEvent,
  type Renderable,
} from '@mantine-vue-tests/core'
import { Tour, TourBeacon } from './Tour'

const TestContainer = createContextContainer(TourBeacon, Tour.Root, {
  active: true,
  stepsCount: 1,
})

const defaultProps = { target: '#beacon-target' }

async function renderWithAct(ui: Renderable) {
  const result = render(ui)
  await new Promise((resolve) => setTimeout(resolve, 0))
  await flush()
  return result
}

describe('@mantine-vue/core/TourBeacon', () => {
  let target: HTMLDivElement

  beforeEach(() => {
    target = document.createElement('div')
    target.id = 'beacon-target'
    document.body.appendChild(target)
  })

  afterEach(() => {
    target.remove()
  })

  it('has correct component name', () => {
    expect((TourBeacon as any).name).toBe('TourBeacon')
  })

  it('renders nothing without target', async () => {
    await renderWithAct(() => h(TestContainer))
    expect(queryAllByRole('button')).toHaveLength(0)
  })

  it('renders a button with default beacon label', async () => {
    await renderWithAct(() => h(TestContainer, defaultProps))
    expect(getByRole('button', { name: 'Start tour' })).toBeTruthy()
  })

  it('supports custom aria-label', async () => {
    await renderWithAct(() =>
      h(TestContainer, { ...defaultProps, 'aria-label': 'Open settings step' }),
    )
    expect(getByRole('button', { name: 'Open settings step' })).toBeTruthy()
  })

  it('forwards rootRef to the rendered button', async () => {
    const rootRef = ref<HTMLButtonElement | null>(null)
    await renderWithAct(() =>
      h(Tour.Root, { active: true, stepsCount: 1 }, () =>
        h(TourBeacon, { ...defaultProps, rootRef }),
      ),
    )
    expect(rootRef.value).toBe(getByRole('button'))
  })

  it('calls onClick when clicked', async () => {
    const onClick = vi.fn()
    await renderWithAct(() => h(TestContainer, { ...defaultProps, onClick }))
    await userEvent.click(getByRole('button'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('applies style and styles.beacon to the beacon element', async () => {
    await renderWithAct(() =>
      h(TestContainer, {
        ...defaultProps,
        style: { maxWidth: '111px' },
        styles: { beacon: { color: 'red' } },
        class: 'custom-beacon',
      }),
    )
    const beacon = getByRole('button')
    expect(beacon.style.maxWidth).toBe('111px')
    expect(beacon.style.color).toBe('red')
    expect(beacon.classList.contains('custom-beacon')).toBe(true)
    expect(beacon.classList.contains('mantine-Tour-beacon')).toBe(true)
  })

  describe('Vue-specific behavior', () => {
    it('renders once a selector target is added to the document', async () => {
      await renderWithAct(() => h(TestContainer, { target: '#late-target' }))
      expect(queryAllByRole('button')).toHaveLength(0)

      const late = document.createElement('div')
      late.id = 'late-target'
      document.body.appendChild(late)
      await new Promise((resolve) => setTimeout(resolve, 0))
      await flush()

      expect(getByRole('button', { name: 'Start tour' })).toBeTruthy()
      late.remove()
    })

    it('supports element ref targets', async () => {
      const elementRef = ref<HTMLElement | null>(target)
      await renderWithAct(() => h(TestContainer, { target: elementRef }))
      expect(getByRole('button', { name: 'Start tour' })).toBeTruthy()
    })
  })
})
