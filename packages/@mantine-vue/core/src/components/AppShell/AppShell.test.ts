import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { rem } from '@mantine-vue/utils'
import { fireEvent, flush, getByRole, getByText, render, tests } from '@mantine-vue-tests/core'
import {
  AppShell,
  AppShellAside,
  AppShellFooter,
  AppShellHeader,
  AppShellMain,
  AppShellNavbar,
  AppShellSection,
  getAppShellVariables,
  useAppShellContext,
  useAppShellResize,
  type AppShellResizeController,
} from './index'
import { DEFAULT_THEME } from '../../core'

if (typeof PointerEvent === 'undefined') {
  ;(globalThis as any).PointerEvent = class PointerEvent extends MouseEvent {
    pointerId: number

    constructor(type: string, init: PointerEventInit & { pointerId?: number } = {}) {
      super(type, init)
      this.pointerId = init.pointerId ?? 0
    }
  }
}

const defaultProps = {}

function renderShell(props: Record<string, any> = {}) {
  return render(() =>
    h(AppShell, props, () => [
      h(AppShellHeader, null, () => 'Header'),
      h(AppShellNavbar, null, () => [
        h(AppShellSection, null, () => 'Navigation'),
        h(AppShellSection, { grow: true }, () => 'Growing navigation'),
      ]),
      h(AppShellAside, null, () => 'Aside'),
      h(AppShellMain, null, () => 'Main'),
      h(AppShellFooter, null, () => 'Footer'),
    ]),
  ).wrapper
}

const TestShell = defineComponent({
  name: 'TestShell',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    const resize = useAppShellResize({ navbar: { min: 100, max: 500 } })
    return () => h(AppShell, { resize, navbar: { width: 300, breakpoint: 'sm' }, ...attrs }, slots)
  },
})

function mockSectionSize(width: number, height: number) {
  return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width,
    height,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    x: 0,
    y: 0,
  } as any)
}

async function drag(handle: HTMLElement, deltaX: number, deltaY = 0) {
  await fireEvent.dispatch(
    handle,
    new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 0, clientY: 0 }),
  )
  await fireEvent.dispatch(
    document,
    new PointerEvent('pointermove', { bubbles: true, clientX: deltaX, clientY: deltaY }),
  )
  await fireEvent.dispatch(
    document,
    new PointerEvent('pointerup', { bubbles: true, clientX: deltaX, clientY: deltaY }),
  )
}

/** Generated CSS with whitespace removed, so assertions do not depend on serializer spacing. */
function getInlineStyles() {
  return Array.from(document.querySelectorAll('style'))
    .map((element) => element.innerHTML)
    .join('')
    .replace(/\s+/g, '')
}

const css = (value: string) => value.replace(/\s+/g, '')

describe('@mantine-vue/core/AppShell', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  tests.itSupportsSystemProps({
    component: AppShell,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'AppShell',
    stylesApiSelectors: ['root'],
  })

  it('sets data-layout attribute based on layout prop', () => {
    const { container } = render(() => h(AppShell, { layout: 'alt' }))
    expect(container.querySelector('.mantine-AppShell-root')!.getAttribute('data-layout')).toBe(
      'alt',
    )
  })

  it('sets data-disabled attribute based on disabled prop', async () => {
    const { container, rerender } = render(() => h(AppShell, { disabled: true }))
    expect(container.querySelector('.mantine-AppShell-root')!.hasAttribute('data-disabled')).toBe(
      true,
    )

    await rerender(() => h(AppShell, { disabled: false }))
    expect(container.querySelector('.mantine-AppShell-root')!.hasAttribute('data-disabled')).toBe(
      false,
    )
  })

  it('scopes generated styles to the shell id when a resize controller is given', async () => {
    const { container } = render(() => h(TestShell))
    await flush()
    const shellId = container.querySelector('.mantine-AppShell-root')!.getAttribute('id')
    expect(getInlineStyles()).toContain(`#${shellId}`)
  })

  it('sets data-resizing while a section is being resized', async () => {
    vi.useFakeTimers()

    const ActiveShell = defineComponent({
      setup() {
        const resize = useAppShellResize({ navbar: {} })
        return () => [
          h('button', { type: 'button', onClick: () => resize.startResize('navbar') }, 'start'),
          h(AppShell, { resize, navbar: { width: 300, breakpoint: 'sm' } }),
        ]
      },
    })

    const { container } = render(() => h(ActiveShell))
    vi.advanceTimersByTime(300)
    await nextTick()

    expect(container.querySelector('.mantine-AppShell-root')!.hasAttribute('data-resizing')).toBe(
      false,
    )

    getByText('start').click()
    await nextTick()
    expect(container.querySelector('.mantine-AppShell-root')!.hasAttribute('data-resizing')).toBe(
      true,
    )
  })

  it('escapes the shell id in the generated stylesheet selector', async () => {
    render(() => h(TestShell, { id: 'app:shell' }))
    await flush()
    expect(getInlineStyles()).toContain('#app\\:shell{')
  })

  it('escapes the shell id in the generated stylesheet selector in static mode', async () => {
    render(() =>
      h(AppShell, { id: 'app.shell', mode: 'static', navbar: { width: 300, breakpoint: 'sm' } }),
    )
    await flush()
    expect(getInlineStyles()).toContain('#app\\.shell{')
  })

  it('writes the committed size to the generated stylesheet', async () => {
    mockSectionSize(300, 800)
    render(() => h(TestShell, null, () => h(AppShellNavbar, null, () => 'navbar')))
    await flush()

    expect(getInlineStyles()).toContain(css(`--app-shell-navbar-width:${rem(300)}`))

    await drag(getByRole('separator'), 50)

    const styles = getInlineStyles()
    expect(styles).toContain(css(`--app-shell-navbar-width:min(${rem(350)}`))
    expect(styles).not.toContain(css(`--app-shell-navbar-width:${rem(300)}`))
  })

  it('writes initialSizes to the generated stylesheet and the handle', async () => {
    mockSectionSize(300, 800)

    const InitialSizesShell = defineComponent({
      setup() {
        const resize = useAppShellResize({
          navbar: { min: 100, max: 500 },
          initialSizes: { navbar: 420 },
        })
        return () =>
          h(AppShell, { resize, navbar: { width: 300, breakpoint: 'sm' } }, () =>
            h(AppShellNavbar, null, () => 'navbar'),
          )
      },
    })

    render(() => h(InitialSizesShell))
    await flush()

    expect(getInlineStyles()).toContain(css(`--app-shell-navbar-width:min(${rem(420)}`))
    expect(getByRole('separator').getAttribute('aria-valuenow')).toBe('420')
  })

  it('hides the resize handle below the navbar breakpoint in the generated stylesheet', async () => {
    render(() => h(TestShell, null, () => h(AppShellNavbar, null, () => 'navbar')))
    await flush()

    expect(getInlineStyles()).toMatch(
      /@media\(max-width:[^)]+\)\{#[^{]+\{[^}]*--app-shell-navbar-resize-handle-display:none/,
    )
  })

  it('sets data-resizing while a keyboard or programmatic size commit settles', async () => {
    vi.useFakeTimers()
    mockSectionSize(300, 800)
    const controllerRef: { current: AppShellResizeController | null } = { current: null }

    const SettlingShell = defineComponent({
      setup() {
        const resize = useAppShellResize({ navbar: { min: 100, max: 500 } })
        controllerRef.current = resize
        return () =>
          h(AppShell, { resize, navbar: { width: 300, breakpoint: 'sm' } }, () =>
            h(AppShellNavbar, null, () => 'navbar'),
          )
      },
    })

    const { container } = render(() => h(SettlingShell))
    const root = container.querySelector('.mantine-AppShell-root') as HTMLElement

    vi.advanceTimersByTime(300)
    await nextTick()
    expect(root.hasAttribute('data-resizing')).toBe(false)

    await fireEvent.keyDown(getByRole('separator'), { key: 'ArrowRight' })
    expect(root.hasAttribute('data-resizing')).toBe(true)
    expect(getInlineStyles()).toContain(css(`--app-shell-navbar-width:min(${rem(310)}`))

    vi.advanceTimersByTime(300)
    await nextTick()
    expect(root.hasAttribute('data-resizing')).toBe(false)

    controllerRef.current!.resetAll()
    await nextTick()
    expect(root.hasAttribute('data-resizing')).toBe(true)
    expect(getInlineStyles()).toContain(css(`--app-shell-navbar-width:${rem(300)}`))

    vi.advanceTimersByTime(300)
    await nextTick()
    expect(root.hasAttribute('data-resizing')).toBe(false)
  })

  it('keeps the context value stable when the shell re-renders after mounting', async () => {
    vi.useFakeTimers()
    const values = new Set<unknown>()

    const Consumer = defineComponent({
      setup() {
        values.add(useAppShellContext())
        return () => null
      },
    })

    render(() => h(AppShell, { transitionDuration: 10 }, () => h(Consumer)))
    vi.advanceTimersByTime(50)
    await nextTick()

    expect(values.size).toBe(1)
  })

  it('creates base fixed-layout variables', () => {
    const result = getAppShellVariables({
      navbar: { width: 240, breakpoint: 'sm' },
      aside: { width: 180, breakpoint: 'md' },
      header: { height: 60 },
      footer: { height: 40 },
      padding: 'md',
      theme: DEFAULT_THEME,
      mode: 'fixed',
    })

    expect(result.baseStyles['--app-shell-navbar-width']).toBe('calc(15rem * var(--mantine-scale))')
    expect(result.baseStyles['--app-shell-navbar-offset']).toBe(
      'calc(15rem * var(--mantine-scale))',
    )
    expect(result.baseStyles['--app-shell-aside-width']).toBe(
      'calc(11.25rem * var(--mantine-scale))',
    )
    expect(result.baseStyles['--app-shell-header-offset']).toBe(
      'calc(3.75rem * var(--mantine-scale))',
    )
    expect(result.baseStyles['--app-shell-footer-offset']).toBe(
      'calc(2.5rem * var(--mantine-scale))',
    )
    expect(result.baseStyles['--app-shell-padding']).toBe('var(--mantine-spacing-md)')
  })

  it('creates responsive collapse and static-grid variables', () => {
    const result = getAppShellVariables({
      navbar: { width: { base: 200, lg: 300 }, breakpoint: 'sm', collapsed: { mobile: true } },
      aside: { width: 160, breakpoint: 'md', collapsed: { desktop: true } },
      header: { height: { base: 50, md: 70 } },
      padding: { base: 'xs', md: 'lg' },
      theme: DEFAULT_THEME,
      mode: 'static',
    })
    const serialized = JSON.stringify(result.media)

    expect(result.baseStyles['--app-shell-main-grid-row']).toBe('2')
    expect(result.baseStyles['--app-shell-header-position']).toBe('sticky')
    expect(serialized).toContain('--app-shell-navbar-transform')
    expect(serialized).toContain('--app-shell-aside-display')
    expect(serialized).toContain('--app-shell-padding')
    expect(serialized).toContain('--app-shell-header-height')
  })

  it('renders all semantic compound components and inherited state', () => {
    const wrapper = renderShell({
      header: { height: 60 },
      footer: { height: 40 },
      navbar: { width: 220, breakpoint: 'sm' },
      aside: { width: 180, breakpoint: 'md' },
      zIndex: 120,
    })

    expect(wrapper.find('header').text()).toBe('Header')
    expect(wrapper.find('nav').text()).toContain('Navigation')
    expect(wrapper.find('aside').text()).toBe('Aside')
    expect(wrapper.find('main').text()).toBe('Main')
    expect(wrapper.find('footer').text()).toBe('Footer')
    expect(wrapper.find('header').attributes('data-with-border')).toBeDefined()
    expect(wrapper.find('nav').attributes('style')).toContain(
      '--app-shell-navbar-z-index: calc(120 + 1)',
    )
    expect(wrapper.find('.mantine-AppShell-section[data-grow]').exists()).toBe(true)
  })

  it('injects responsive styles and supports static mode', () => {
    const wrapper = renderShell({
      mode: 'static',
      id: 'dashboard-shell',
      header: { height: 64 },
      navbar: { width: { base: 200, md: 260 }, breakpoint: 'sm' },
      padding: { base: 'xs', md: 'lg' },
    })
    const root = wrapper.find('#dashboard-shell')
    const inlineStyles = root.find('style[data-mantine-inline-styles]').element.textContent ?? ''

    expect(root.attributes('data-mode')).toBe('static')
    expect(inlineStyles).toContain('#dashboard-shell')
    expect(inlineStyles).toContain('--app-shell-navbar-width: calc(12.5rem * var(--mantine-scale))')
    expect(inlineStyles).toContain('@media')
  })

  it('hides structural regions when disabled but keeps main content', () => {
    const wrapper = renderShell({ disabled: true })

    expect(wrapper.find('header').exists()).toBe(false)
    expect(wrapper.find('nav').exists()).toBe(false)
    expect(wrapper.find('aside').exists()).toBe(false)
    expect(wrapper.find('footer').exists()).toBe(false)
    expect(wrapper.find('main').text()).toBe('Main')
  })

  it('exposes the Mantine compound API', () => {
    expect(AppShell.Header).toBe(AppShellHeader)
    expect(AppShell.Navbar).toBe(AppShellNavbar)
    expect(AppShell.Aside).toBe(AppShellAside)
    expect(AppShell.Main).toBe(AppShellMain)
    expect(AppShell.Footer).toBe(AppShellFooter)
    expect(AppShell.Section).toBe(AppShellSection)
  })
})
