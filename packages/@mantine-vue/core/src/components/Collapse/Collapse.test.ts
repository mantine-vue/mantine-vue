import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { getByText, render, tests } from '@mantine-vue-tests/core'
import { Collapse } from './index'

const defaultProps = {
  expanded: true,
}

function withProvider(props: Record<string, any> = {}, children?: any) {
  return render(() => h(Collapse, props, children)).wrapper
}

describe('@mantine-vue/core/Collapse', () => {
  tests.itSupportsSystemProps({
    component: Collapse,
    props: defaultProps,
    slots: { default: () => h('div', { style: { height: '20vh' } }) },
    children: true,
    classes: false,
    displayName: 'Collapse',
    providerDefaultProps: {
      props: { transitionDuration: 0 },
      read: (container) =>
        (container.firstElementChild as HTMLElement | null)?.style.boxSizing ?? null,
      expected: '',
    },
  })

  it('applies style when transitionDuration is 0', () => {
    render(() =>
      h(Collapse, { expanded: true, transitionDuration: 0, style: { background: 'red' } }, () =>
        h('div', 'content'),
      ),
    )
    expect(getByText('content').parentElement!.style.background).toBe('red')
  })

  it('forwards rootRef when transitionDuration is 0', () => {
    const rootRef = ref<HTMLElement | null>(null)
    render(() =>
      h(Collapse, { expanded: true, transitionDuration: 0, rootRef }, () => h('div', 'content')),
    )
    expect(rootRef.value).not.toBeNull()
  })

  it('renders expanded content with vertical collapse props', () => {
    const wrapper = withProvider({ expanded: true }, () => h('div', 'Content'))
    const root = wrapper.find('div')

    expect(root.attributes('aria-hidden')).toBe('false')
    expect(root.attributes('inert')).toBe('false')
    expect(root.attributes('style')).toContain('box-sizing: border-box')
    expect(root.text()).toBe('Content')
  })

  it('keeps collapsed content mounted by default', () => {
    const wrapper = withProvider({ expanded: false }, () => h('div', 'Content'))
    const root = wrapper.find('div')

    expect(root.attributes('aria-hidden')).toBe('true')
    expect(root.attributes('inert')).toBe('true')
    expect(root.attributes('style')).toContain('height: 0px')
    expect(root.text()).toBe('Content')
  })

  it('unmounts collapsed content when keepMounted is false', () => {
    const wrapper = withProvider({ expanded: false, keepMounted: false }, () => h('div', 'Content'))
    expect(wrapper.text()).not.toContain('Content')
  })

  it('supports horizontal orientation and transition callbacks', async () => {
    const onTransitionEnd = vi.fn()
    const wrapper = withProvider(
      { expanded: true, orientation: 'horizontal', onTransitionEnd },
      () => h('div', 'Content'),
    )
    const root = wrapper.find('div')

    expect(root.attributes('style')).toContain('box-sizing: border-box')
    const event = new Event('transitionend') as TransitionEvent
    Object.defineProperty(event, 'propertyName', { value: 'width' })
    root.element.dispatchEvent(event)
    expect(onTransitionEnd).toHaveBeenCalledTimes(1)
  })
})
