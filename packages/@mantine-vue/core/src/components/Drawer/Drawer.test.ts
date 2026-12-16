import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, render as renderUi, tests } from '@mantine-vue-tests/core'
import {
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  DrawerRoot,
  DrawerTitle,
} from './index'

const defaultProps = {
  opened: true,
  onClose: () => {},
  title: 'test-title',
  withinPortal: false,
}

function render(component: () => any) {
  return renderUi(component).wrapper
}

const createDrawerContextContainer = (component: any) =>
  createContextContainer(component, DrawerRoot, defaultProps)

const compoundParts = [
  ['DrawerBody', DrawerBody, '.mantine-Drawer-body'],
  ['DrawerCloseButton', DrawerCloseButton, '.mantine-Drawer-close'],
  ['DrawerContent', DrawerContent, '.mantine-Drawer-content'],
  ['DrawerHeader', DrawerHeader, '.mantine-Drawer-header'],
  ['DrawerOverlay', DrawerOverlay, '.mantine-Drawer-overlay'],
  ['DrawerTitle', DrawerTitle, '.mantine-Drawer-title'],
] as const

describe('@mantine-vue/core/Drawer', () => {
  tests.itSupportsSystemProps({
    component: Drawer,
    props: defaultProps,
    children: true,
    displayName: 'Drawer',
    stylesApiSelectors: ['root', 'body', 'close', 'content', 'header', 'inner', 'overlay', 'title'],
    selector: '.mantine-Drawer-root',
    variantSelector: '.mantine-Drawer-root',
    sizeSelector: '.mantine-Drawer-root',
  })

  it('does not render overlay when withOverlay is false', async () => {
    const { container, rerender } = renderUi(() =>
      h(Drawer, { ...defaultProps, withOverlay: false }),
    )
    expect(container.querySelector('.mantine-Drawer-overlay')).toBe(null)

    await rerender(() => h(Drawer, { ...defaultProps, withOverlay: true }))
    expect(container.querySelector('.mantine-Drawer-overlay')).not.toBe(null)
  })

  it('does not render header if title and withCloseButton are not provided', async () => {
    const { container, rerender } = renderUi(() =>
      h(Drawer, { ...defaultProps, title: null, withCloseButton: true }),
    )
    expect(container.querySelector('.mantine-Drawer-header')).not.toBe(null)

    await rerender(() =>
      h(Drawer, { ...defaultProps, withCloseButton: false, title: 'test-title' }),
    )
    expect(container.querySelector('.mantine-Drawer-header')).not.toBe(null)

    await rerender(() => h(Drawer, { ...defaultProps, withCloseButton: false, title: null }))
    expect(container.querySelector('.mantine-Drawer-header')).toBe(null)
  })

  it('applies zIndex={0} to both root and overlay', () => {
    const { container } = renderUi(() => h(Drawer, { ...defaultProps, zIndex: 0 }))
    const root = container.querySelector<HTMLElement>('.mantine-Drawer-root')!
    const overlay = container.querySelector<HTMLElement>('.mantine-Drawer-overlay')!

    expect(root.style.getPropertyValue('--mb-z-index')).toBe('0')
    expect(overlay.style.getPropertyValue('--overlay-z-index')).toBe('0')
  })

  it('renders given title', () => {
    const { container } = renderUi(() => h(Drawer, { ...defaultProps, title: 'test-title' }))
    expect(container.querySelector('.mantine-Drawer-title')!.textContent).toContain('test-title')
  })

  it('exposes compound components', () => {
    expect(Drawer.Root).toBe(DrawerRoot)
    expect(Drawer.Overlay).toBe(DrawerOverlay)
    expect(Drawer.Content).toBe(DrawerContent)
    expect(Drawer.Body).toBe(DrawerBody)
    expect(Drawer.Header).toBe(DrawerHeader)
    expect(Drawer.Title).toBe(DrawerTitle)
    expect(Drawer.CloseButton).toBe(DrawerCloseButton)
  })

  it('applies display: none style when keepMounted is set and opened is false (transitionDuration is 0)', () => {
    const { container } = renderUi(
      () =>
        h(Drawer, {
          ...defaultProps,
          opened: false,
          keepMounted: true,
          transitionProps: { duration: 0 },
        }),
      undefined,
      { env: 'default' },
    )
    expect(container.querySelector<HTMLElement>('.mantine-Drawer-content')!.style.display).toBe(
      'none',
    )
  })

  it('renders overlay, title, body, and requested position', () => {
    const wrapper = render(() =>
      h(
        Drawer,
        {
          opened: true,
          onClose: () => {},
          withinPortal: false,
          title: 'Navigation',
          position: 'right',
        },
        () => 'Links',
      ),
    )

    expect(wrapper.find('.mantine-Drawer-overlay').exists()).toBe(true)
    expect(wrapper.find('.mantine-Drawer-title').text()).toBe('Navigation')
    expect(wrapper.find('.mantine-Drawer-body').text()).toBe('Links')
    expect(wrapper.find('.mantine-Drawer-root').attributes('data-position')).toBe('right')
  })
})

describe('@mantine-vue/core/DrawerRoot', () => {
  tests.itSupportsSystemProps({
    component: DrawerRoot,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'DrawerRoot',
    stylesApiSelectors: ['root'],
    selector: '.mantine-Drawer-root',
    variantSelector: '.mantine-Drawer-root',
    sizeSelector: '.mantine-Drawer-root',
    stylesApiName: 'Drawer',
  })
})

for (const [name, component, selector] of compoundParts) {
  describe(`@mantine-vue/core/${name}`, () => {
    tests.itSupportsSystemProps({
      component: createDrawerContextContainer(component),
      props: {},
      children: true,
      compound: true,
      displayName: name,
      selector,
      variantSelector: selector,
      sizeSelector: selector,
    })

    describe('Vue-specific behavior', () => {
      function withProvider(component: any, props: Record<string, any>, slots?: any) {
        return render(() => h(component, props, slots))
      }

      it('Drawer renders on the requested side and closes from its button', async () => {
        const onClose = vi.fn()
        const wrapper = withProvider(
          Drawer,
          { opened: true, onClose, withinPortal: false, title: 'Navigation', position: 'right' },
          { default: () => 'Links' },
        )

        expect(wrapper.find('[data-position="right"]').exists()).toBe(true)
        expect(wrapper.text()).toContain('Navigation')
        await wrapper.find('button').trigger('click')
        expect(onClose).toHaveBeenCalledOnce()
        expect(Drawer.Root).toBeDefined()
        expect(Drawer.Overlay).toBeDefined()
      })
    })
  })
}
