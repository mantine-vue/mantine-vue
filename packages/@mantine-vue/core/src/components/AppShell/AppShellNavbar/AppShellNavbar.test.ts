import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import {
  createContextContainer,
  getByRole,
  getByText,
  render,
  tests,
} from '@mantine-vue-tests/core'
import { AppShell } from '../AppShell'
import { useAppShellResize } from '../use-app-shell-resize/use-app-shell-resize'
import { AppShellNavbar } from './AppShellNavbar'

const TestContainer = createContextContainer(AppShellNavbar, AppShell, {})

const ResizableContainer = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    const resize = useAppShellResize({ navbar: { min: 100, max: 500 } })
    return () =>
      h(AppShell, { resize, navbar: { width: 300, breakpoint: 'sm' } }, () =>
        h(AppShellNavbar, attrs),
      )
  },
})

const defaultProps = {}

describe('@mantine-vue/core/AppShellNavbar', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'AppShellNavbar',
    stylesApiSelectors: ['navbar'],
    selector: '.mantine-AppShell-navbar',
    stylesApiName: 'AppShell',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: AppShellNavbar,
    props: defaultProps,
    error: 'AppShell was not found in tree',
  })

  it('sets data-with-border attribute based on withBorder prop', async () => {
    const { container, rerender } = render(() => h(TestContainer, { withBorder: true }))
    expect(
      container.querySelector('.mantine-AppShell-navbar')!.getAttribute('data-with-border'),
    ).toBe('true')

    await rerender(() => h(TestContainer, { withBorder: false }))
    expect(
      container.querySelector('.mantine-AppShell-navbar')!.hasAttribute('data-with-border'),
    ).toBe(false)
  })

  it('does not throw when innerHTML is used without children on a non-resizable section', () => {
    expect(() => render(() => h(TestContainer, { innerHTML: '<span>navbar</span>' }))).not.toThrow()
    expect(getByText('navbar')).toBeTruthy()
  })

  it('does not throw when innerHTML is used on a resizable section', () => {
    expect(() =>
      render(() => h(ResizableContainer, { innerHTML: '<span>navbar</span>' })),
    ).not.toThrow()
    expect(getByText('navbar')).toBeTruthy()
    expect(getByRole('separator')).toBeTruthy()
  })
})
