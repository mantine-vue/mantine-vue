import { describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { getByLabelText, getByText, render, tests } from '@mantine-vue-tests/core'
import { Scroller } from './Scroller'

const content = () => h('div', { style: { width: '1000px' } }, 'Test content')

const renderScroller = (props: Record<string, any> = {}, children: any = content) =>
  render(() => h(Scroller, props, children))

const testId = (id: string) => document.querySelector(`[data-testid="${id}"]`)

describe('@mantine-vue/core/Scroller', () => {
  tests.itSupportsSystemProps({
    component: Scroller,
    props: {},
    slots: { default: content },
    varsResolver: true,
    children: true,
    displayName: 'Scroller',
    stylesApiSelectors: ['root', 'container', 'content'],
  })

  it('renders children inside content element', () => {
    renderScroller({}, () => 'test-children')
    expect(getByText('test-children')).toBeTruthy()
  })

  it('supports custom scrollAmount prop', () => {
    const { container } = renderScroller({ scrollAmount: 500 })
    expect(container.querySelector('.mantine-Scroller-root')).not.toBe(null)
  })

  it('renders start control when showStartControl is true', () => {
    renderScroller({ showStartControl: true })
    expect(getByLabelText('Scroll left')).toBeTruthy()
  })

  it('renders end control when showEndControl is true', () => {
    renderScroller({ showEndControl: true })
    expect(getByLabelText('Scroll right')).toBeTruthy()
  })

  it('renders both controls when both show props are true', () => {
    renderScroller({ showStartControl: true, showEndControl: true })
    expect(getByLabelText('Scroll left')).toBeTruthy()
    expect(getByLabelText('Scroll right')).toBeTruthy()
  })

  it('applies startControlProps to start control', () => {
    renderScroller({
      showStartControl: true,
      startControlProps: { 'aria-label': 'Custom start label' },
    })
    expect(getByLabelText('Custom start label')).toBeTruthy()
  })

  it('applies endControlProps to end control', () => {
    renderScroller({ showEndControl: true, endControlProps: { 'aria-label': 'Custom end label' } })
    expect(getByLabelText('Custom end label')).toBeTruthy()
  })

  it('renders custom startControlIcon', () => {
    renderScroller({
      showStartControl: true,
      startControlIcon: h('span', { 'data-testid': 'custom-start-icon' }),
    })
    expect(testId('custom-start-icon')).not.toBe(null)
  })

  it('renders custom endControlIcon', () => {
    renderScroller({
      showEndControl: true,
      endControlIcon: h('span', { 'data-testid': 'custom-end-icon' }),
    })
    expect(testId('custom-end-icon')).not.toBe(null)
  })

  it('sets data-position attribute on controls', () => {
    renderScroller({ showStartControl: true, showEndControl: true })
    expect(getByLabelText('Scroll left').getAttribute('data-position')).toBe('start')
    expect(getByLabelText('Scroll right').getAttribute('data-position')).toBe('end')
  })

  it('updates controls when content width changes without resizing the container', async () => {
    const originalResizeObserver = window.ResizeObserver
    let notifyResize = (_target: Element) => {}

    window.ResizeObserver = class implements ResizeObserver {
      private targets = new Set<Element>()

      constructor(private callback: ResizeObserverCallback) {
        notifyResize = (target) => {
          if (this.targets.has(target)) {
            this.callback([], this)
          }
        }
      }

      observe(target: Element) {
        this.targets.add(target)
      }

      unobserve(target: Element) {
        this.targets.delete(target)
      }

      disconnect() {
        this.targets.clear()
      }
    }

    try {
      const { container } = renderScroller({}, () => 'Changing content')
      await nextTick()
      const viewport = container.querySelector('.mantine-Scroller-container') as HTMLElement
      const contentElement = container.querySelector('.mantine-Scroller-content') as HTMLElement
      const endControl = getByLabelText('Scroll right')

      Object.defineProperty(viewport, 'clientWidth', { value: 100 })
      Object.defineProperty(viewport, 'scrollWidth', { value: 100, writable: true })

      expect(endControl.hasAttribute('data-hidden')).toBe(true)

      Object.defineProperty(viewport, 'scrollWidth', { value: 300, writable: true })
      notifyResize(contentElement)
      await nextTick()
      expect(endControl.hasAttribute('data-hidden')).toBe(false)

      Object.defineProperty(viewport, 'scrollWidth', { value: 100, writable: true })
      notifyResize(contentElement)
      await nextTick()
      expect(endControl.hasAttribute('data-hidden')).toBe(true)
    } finally {
      window.ResizeObserver = originalResizeObserver
    }
  })

  describe('Vue-specific behavior', () => {
    function withProvider(
      component: any,
      props: Record<string, any> = {},
      slots?: Record<string, any>,
    ) {
      return render(() => h(component, props, slots)).wrapper
    }

    it('renders controls and content', () => {
      const wrapper = withProvider(
        Scroller,
        { showStartControl: true, showEndControl: true, controlSize: 40 },
        { default: () => [h('span', 'One'), h('span', 'Two')] },
      )

      expect(wrapper.text()).toContain('One')
      expect(wrapper.text()).toContain('Two')
      expect(wrapper.findAll('.mantine-Scroller-control')).toHaveLength(2)
      expect(wrapper.find('.mantine-Scroller-root').attributes('style')).toContain(
        '--scroller-control-size: calc(2.5rem * var(--mantine-scale))',
      )
    })
    it('scrolls start and end with configured amount', async () => {
      const wrapper = withProvider(
        Scroller,
        { showStartControl: true, showEndControl: true, scrollAmount: 125 },
        { default: () => h('span', 'Scrollable') },
      )
      const container = wrapper.find('.mantine-Scroller-container').element as HTMLDivElement
      const scrollBy = vi.fn()
      container.scrollBy = scrollBy

      await wrapper.find('[data-position="end"]').trigger('click')
      await wrapper.find('[data-position="start"]').trigger('click')

      expect(scrollBy).toHaveBeenNthCalledWith(1, { left: 125, behavior: 'smooth' })
      expect(scrollBy).toHaveBeenNthCalledWith(2, { left: -125, behavior: 'smooth' })
    })
    it('applies hidden controls by scroll state and supports custom icons', () => {
      const wrapper = withProvider(
        Scroller,
        { startControlIcon: 'S', endControlIcon: 'E' },
        { default: () => h('span', 'Item') },
      )
      const controls = wrapper.findAll('.mantine-Scroller-control')

      expect(controls[0].attributes('data-hidden')).toBeDefined()
      expect(controls[1].attributes('data-hidden')).toBeDefined()
      expect(controls[0].text()).toBe('S')
      expect(controls[1].text()).toBe('E')
    })
    it('Scroller: renders #startControlIcon and #endControlIcon slots, slots win', () => {
      const fromSlots = withProvider(
        Scroller,
        {},
        {
          default: () => h('div', 'content'),
          startControlIcon: () => h('span', { class: 'slot-start' }, '<'),
          endControlIcon: () => h('span', { class: 'slot-end' }, '>'),
        },
      )
      expect(fromSlots.find('.slot-start').exists()).toBe(true)
      expect(fromSlots.find('.slot-end').exists()).toBe(true)

      const both = withProvider(
        Scroller,
        { startControlIcon: h('span', { class: 'prop-start' }, '<') },
        {
          default: () => h('div', 'content'),
          startControlIcon: () => h('span', { class: 'slot-start' }, '<'),
        },
      )
      expect(both.find('.slot-start').exists()).toBe(true)
      expect(both.find('.prop-start').exists()).toBe(false)
    })
  })
})
