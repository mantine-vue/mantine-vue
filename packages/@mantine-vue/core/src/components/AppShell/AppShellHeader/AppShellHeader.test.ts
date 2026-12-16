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
import { AppShellHeader } from './AppShellHeader'

const TestContainer = createContextContainer(AppShellHeader, AppShell, {})

const ResizableContainer = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    const resize = useAppShellResize({ header: { min: 40, max: 500 } })
    return () =>
      h(AppShell, { resize, header: { height: 300, breakpoint: 'sm' } }, () =>
        h(AppShellHeader, attrs),
      )
  },
})

const defaultProps = {}

describe('@mantine-vue/core/AppShellHeader', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'AppShellHeader',
    stylesApiSelectors: ['header'],
    selector: '.mantine-AppShell-header',
    stylesApiName: 'AppShell',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: AppShellHeader,
    props: defaultProps,
    error: 'AppShell was not found in tree',
  })

  it('sets data-with-border attribute based on withBorder prop', async () => {
    const { container, rerender } = render(() => h(TestContainer, { withBorder: true }))
    expect(
      container.querySelector('.mantine-AppShell-header')!.getAttribute('data-with-border'),
    ).toBe('true')

    await rerender(() => h(TestContainer, { withBorder: false }))
    expect(
      container.querySelector('.mantine-AppShell-header')!.hasAttribute('data-with-border'),
    ).toBe(false)
  })

  it('does not throw when innerHTML is used without children on a non-resizable section', () => {
    expect(() => render(() => h(TestContainer, { innerHTML: '<span>header</span>' }))).not.toThrow()
    expect(getByText('header')).toBeTruthy()
  })

  it('does not throw when innerHTML is used on a resizable section', () => {
    expect(() =>
      render(() => h(ResizableContainer, { innerHTML: '<span>header</span>' })),
    ).not.toThrow()
    expect(getByText('header')).toBeTruthy()
    expect(getByRole('separator')).toBeTruthy()
  })
})
