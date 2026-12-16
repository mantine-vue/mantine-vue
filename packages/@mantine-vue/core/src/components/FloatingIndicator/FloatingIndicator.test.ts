import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { FloatingIndicator } from './index'

const defaultProps = {
  target: document.createElement('div'),
  parent: document.createElement('div'),
  transitionDuration: 150,
  displayAfterTransitionEnd: false,
}

function withProvider(component: any, _options: Record<string, any> = {}) {
  return render(() => component()).wrapper
}

function rect(value: Partial<DOMRect>) {
  return {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    width: 0,
    height: 0,
    bottom: 0,
    right: 0,
    ...value,
    toJSON: () => ({}),
  } as DOMRect
}

describe('@mantine-vue/core/FloatingIndicator', () => {
  tests.itSupportsSystemProps({
    component: FloatingIndicator,
    props: defaultProps,
    varsResolver: true,
    children: true,
    // Some styles are overridden by the style attribute
    styleProps: false,
    displayName: 'FloatingIndicator',
    stylesApiSelectors: ['root'],
  })

  it('normalizes geometry when parent container is scaled', async () => {
    const parent = document.createElement('div')
    const target = document.createElement('div')
    const indicatorRef = ref<HTMLElement | null>(null)

    Object.defineProperty(parent, 'offsetWidth', { value: 200, configurable: true })
    Object.defineProperty(parent, 'offsetHeight', { value: 100, configurable: true })
    vi.spyOn(parent, 'getBoundingClientRect').mockReturnValue(
      rect({
        top: 100,
        left: 100,
        width: 100,
        height: 50,
        bottom: 150,
        right: 200,
        x: 100,
        y: 100,
      }),
    )
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(
      rect({ top: 125, left: 150, width: 50, height: 25, bottom: 150, right: 200, x: 150, y: 125 }),
    )

    render(() => h(FloatingIndicator, { rootRef: indicatorRef, parent, target }))
    await nextTick()

    expect(indicatorRef.value!.style.width).toBe('100px')
    expect(indicatorRef.value!.style.height).toBe('50px')
    expect(indicatorRef.value!.style.transform).toBe('translateY(50px) translateX(100px)')
  })

  it('updates position when target is moved within parent', async () => {
    const parent = document.createElement('div')
    const sibling = document.createElement('div')
    const target = document.createElement('div')
    parent.append(sibling, target)
    document.body.append(parent)
    const indicatorRef = ref<HTMLElement | null>(null)

    vi.spyOn(parent, 'getBoundingClientRect').mockReturnValue(
      rect({ width: 100, height: 100, bottom: 100, right: 100 }),
    )
    vi.spyOn(target, 'getBoundingClientRect').mockImplementation(() => {
      const top = Array.from(parent.children).indexOf(target) * 50
      return rect({ top, width: 100, height: 50, bottom: top + 50, right: 100, y: top })
    })

    render(() => h(FloatingIndicator, { rootRef: indicatorRef, parent, target }))
    await nextTick()
    expect(indicatorRef.value!.style.transform).toBe('translateY(50px) translateX(0px)')

    parent.prepend(target)
    // MutationObserver callbacks run as microtasks
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()

    expect(indicatorRef.value!.style.transform).toBe('translateY(0px) translateX(0px)')
    parent.remove()
  })

  it('renders only when target and parent are provided and positions against target', async () => {
    const parent = document.createElement('div')
    const target = document.createElement('button')
    const targetRef = ref<HTMLElement | null>(null)
    const parentRef = ref<HTMLElement | null>(null)

    parent.appendChild(target)
    document.body.appendChild(parent)

    Object.defineProperty(parent, 'getBoundingClientRect', {
      value: () => ({ top: 10, left: 20, width: 200, height: 80, right: 220, bottom: 90 }),
    })
    Object.defineProperty(target, 'getBoundingClientRect', {
      value: () => ({ top: 25, left: 50, width: 70, height: 30, right: 120, bottom: 55 }),
    })

    const wrapper = withProvider(() =>
      h(FloatingIndicator, {
        parent: parentRef.value,
        target: targetRef.value,
        transitionDuration: 0,
      }),
    )

    expect(wrapper.find('.mantine-FloatingIndicator-root').exists()).toBe(false)

    parentRef.value = parent
    targetRef.value = target
    await nextTick()
    await nextTick()

    const indicator = wrapper.find('.mantine-FloatingIndicator-root')
    expect(indicator.exists()).toBe(true)
    expect((indicator.element as HTMLElement).style.width).toBe('70px')
    expect((indicator.element as HTMLElement).style.height).toBe('30px')

    wrapper.unmount()
    document.body.removeChild(parent)
  })
})
