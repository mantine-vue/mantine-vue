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
import { AppShellAside } from './AppShellAside'

const TestContainer = createContextContainer(AppShellAside, AppShell, {})

const ResizableContainer = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    const resize = useAppShellResize({ aside: { min: 40, max: 500 } })
    return () =>
      h(AppShell, { resize, aside: { width: 300, breakpoint: 'sm' } }, () =>
        h(AppShellAside, attrs),
      )
  },
})

const defaultProps = {}

describe('@mantine-vue/core/AppShellAside', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'AppShellAside',
    stylesApiSelectors: ['aside'],
    selector: '.mantine-AppShell-aside',
    stylesApiName: 'AppShell',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: AppShellAside,
    props: defaultProps,
    error: 'AppShell was not found in tree',
  })

  it('sets data-with-border attribute based on withBorder prop', async () => {
    const { container, rerender } = render(() => h(TestContainer, { withBorder: true }))
    expect(
      container.querySelector('.mantine-AppShell-aside')!.getAttribute('data-with-border'),
    ).toBe('true')

    await rerender(() => h(TestContainer, { withBorder: false }))
    expect(
      container.querySelector('.mantine-AppShell-aside')!.hasAttribute('data-with-border'),
    ).toBe(false)
  })

  it('does not throw when innerHTML is used without children on a non-resizable section', () => {
    expect(() => render(() => h(TestContainer, { innerHTML: '<span>aside</span>' }))).not.toThrow()
    expect(getByText('aside')).toBeTruthy()
  })

  it('does not throw when innerHTML is used on a resizable section', () => {
    expect(() =>
      render(() => h(ResizableContainer, { innerHTML: '<span>aside</span>' })),
    ).not.toThrow()
    expect(getByText('aside')).toBeTruthy()
    expect(getByRole('separator')).toBeTruthy()
  })
})
