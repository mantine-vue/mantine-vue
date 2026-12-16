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
import { AppShellFooter } from './AppShellFooter'

const TestContainer = createContextContainer(AppShellFooter, AppShell, {})

const ResizableContainer = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    const resize = useAppShellResize({ footer: { min: 40, max: 500 } })
    return () =>
      h(AppShell, { resize, footer: { height: 300, breakpoint: 'sm' } }, () =>
        h(AppShellFooter, attrs),
      )
  },
})

const defaultProps = {}

describe('@mantine-vue/core/AppShellFooter', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'AppShellFooter',
    stylesApiSelectors: ['footer'],
    selector: '.mantine-AppShell-footer',
    stylesApiName: 'AppShell',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: AppShellFooter,
    props: defaultProps,
    error: 'AppShell was not found in tree',
  })

  it('sets data-with-border attribute based on withBorder prop', async () => {
    const { container, rerender } = render(() => h(TestContainer, { withBorder: true }))
    expect(
      container.querySelector('.mantine-AppShell-footer')!.getAttribute('data-with-border'),
    ).toBe('true')

    await rerender(() => h(TestContainer, { withBorder: false }))
    expect(
      container.querySelector('.mantine-AppShell-footer')!.hasAttribute('data-with-border'),
    ).toBe(false)
  })

  it('does not throw when innerHTML is used without children on a non-resizable section', () => {
    expect(() => render(() => h(TestContainer, { innerHTML: '<span>footer</span>' }))).not.toThrow()
    expect(getByText('footer')).toBeTruthy()
  })

  it('does not throw when innerHTML is used on a resizable section', () => {
    expect(() =>
      render(() => h(ResizableContainer, { innerHTML: '<span>footer</span>' })),
    ).not.toThrow()
    expect(getByText('footer')).toBeTruthy()
    expect(getByRole('separator')).toBeTruthy()
  })
})
