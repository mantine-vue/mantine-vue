import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { createContextContainer, fireEvent, render, tests } from '@mantine-vue-tests/core'
import {
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  ModalRoot,
  ModalStack,
  ModalTitle,
} from './index'

const defaultProps = {
  opened: true,
  onClose: () => {},
  title: 'test-title',
  withinPortal: false,
}

const createModalContextContainer = (component: any) =>
  createContextContainer(component, ModalRoot, defaultProps)

const compoundParts = [
  ['ModalBody', ModalBody, '.mantine-Modal-body'],
  ['ModalCloseButton', ModalCloseButton, '.mantine-Modal-close'],
  ['ModalContent', ModalContent, '.mantine-Modal-content'],
  ['ModalHeader', ModalHeader, '.mantine-Modal-header'],
  ['ModalOverlay', ModalOverlay, '.mantine-Modal-overlay'],
  ['ModalTitle', ModalTitle, '.mantine-Modal-title'],
] as const

describe('@mantine-vue/core/Modal', () => {
  tests.itSupportsSystemProps({
    component: Modal,
    props: defaultProps,
    children: true,
    displayName: 'Modal',
    stylesApiSelectors: ['root', 'body', 'close', 'content', 'header', 'inner', 'overlay', 'title'],
    selector: '.mantine-Modal-root',
    variantSelector: '.mantine-Modal-root',
    sizeSelector: '.mantine-Modal-root',
  })

  it('sets data-centered attribute when centered prop is passed', async () => {
    const { container, rerender } = render(() => h(Modal, { ...defaultProps, centered: true }))
    expect(container.querySelector('.mantine-Modal-root')!.hasAttribute('data-centered')).toBe(true)

    await rerender(() => h(Modal, { ...defaultProps, centered: false }))
    expect(container.querySelector('.mantine-Modal-root')!.hasAttribute('data-centered')).toBe(
      false,
    )
  })

  it('sets data-full-screen attribute when fullScreen prop is passed', async () => {
    const { container, rerender } = render(() => h(Modal, { ...defaultProps, fullScreen: true }))
    expect(container.querySelector('.mantine-Modal-root')!.hasAttribute('data-full-screen')).toBe(
      true,
    )

    await rerender(() => h(Modal, { ...defaultProps, fullScreen: false }))
    expect(container.querySelector('.mantine-Modal-root')!.hasAttribute('data-full-screen')).toBe(
      false,
    )
  })

  it('does not render overlay when withOverlay is false', async () => {
    const { container, rerender } = render(() => h(Modal, { ...defaultProps, withOverlay: false }))
    expect(container.querySelector('.mantine-Modal-overlay')).toBe(null)

    await rerender(() => h(Modal, { ...defaultProps, withOverlay: true }))
    expect(container.querySelector('.mantine-Modal-overlay')).not.toBe(null)
  })

  it('does not render header if title and withCloseButton are not provided', async () => {
    const { container, rerender } = render(() =>
      h(Modal, { ...defaultProps, title: null, withCloseButton: true }),
    )
    expect(container.querySelector('.mantine-Modal-header')).not.toBe(null)

    await rerender(() => h(Modal, { ...defaultProps, withCloseButton: false, title: 'test-title' }))
    expect(container.querySelector('.mantine-Modal-header')).not.toBe(null)

    await rerender(() => h(Modal, { ...defaultProps, withCloseButton: false, title: null }))
    expect(container.querySelector('.mantine-Modal-header')).toBe(null)
  })

  it('renders given title', () => {
    const { container } = render(() => h(Modal, { ...defaultProps, title: 'test-title' }))
    expect(container.querySelector('.mantine-Modal-title')!.textContent).toContain('test-title')
  })

  it('exposes compound components', () => {
    expect(Modal.Root).toBe(ModalRoot)
    expect(Modal.Overlay).toBe(ModalOverlay)
    expect(Modal.Content).toBe(ModalContent)
    expect(Modal.Body).toBe(ModalBody)
    expect(Modal.Header).toBe(ModalHeader)
    expect(Modal.Title).toBe(ModalTitle)
    expect(Modal.CloseButton).toBe(ModalCloseButton)
    expect(Modal.Stack).toBe(ModalStack)
  })

  it('applies display: none style when keepMounted is set and opened is false (transitionDuration is 0)', () => {
    const { container } = render(
      () =>
        h(Modal, {
          ...defaultProps,
          opened: false,
          keepMounted: true,
          transitionProps: { duration: 0 },
        }),
      undefined,
      { env: 'default' },
    )
    expect(container.querySelector<HTMLElement>('.mantine-Modal-content')!.style.display).toBe(
      'none',
    )
  })

  it('applies zIndex={0} to both root and overlay', () => {
    const { container } = render(() => h(Modal, { ...defaultProps, zIndex: 0 }))
    const root = container.querySelector<HTMLElement>('.mantine-Modal-root')!
    const overlay = container.querySelector<HTMLElement>('.mantine-Modal-overlay')!

    expect(root.style.getPropertyValue('--mb-z-index')).toBe('0')
    expect(overlay.style.getPropertyValue('--overlay-z-index')).toBe('0')
  })

  it('does not intercept pointer events when the overlay is kept mounted after closing', async () => {
    const { container, rerender } = render(
      () => h(Modal, { ...defaultProps, keepMounted: true, transitionProps: { duration: 0 } }),
      undefined,
      { env: 'default' },
    )
    const overlay = () => container.querySelector<HTMLElement>('.mantine-Modal-overlay')!
    expect(overlay().style.pointerEvents).not.toBe('none')

    await rerender(() =>
      h(Modal, {
        ...defaultProps,
        opened: false,
        keepMounted: true,
        transitionProps: { duration: 0 },
      }),
    )
    expect(overlay().style.pointerEvents).toBe('none')
  })

  it('renders a dialog with title and body content and closes from the overlay', async () => {
    const onClose = vi.fn()
    const { container } = render(() =>
      h(Modal, { ...defaultProps, title: 'Settings', onClose }, () => 'Content'),
    )

    expect(container.querySelector('[role="dialog"]')).not.toBe(null)
    expect(container.querySelector('.mantine-Modal-title')!.textContent).toBe('Settings')
    expect(container.querySelector('.mantine-Modal-body')!.textContent).toBe('Content')

    await fireEvent.click(container.querySelector('.mantine-Modal-overlay')!)
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('@mantine-vue/core/ModalRoot', () => {
  tests.itSupportsSystemProps({
    component: ModalRoot,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'ModalRoot',
    stylesApiSelectors: ['root'],
    selector: '.mantine-Modal-root',
    variantSelector: '.mantine-Modal-root',
    sizeSelector: '.mantine-Modal-root',
    stylesApiName: 'Modal',
  })
})

for (const [name, component, selector] of compoundParts) {
  describe(`@mantine-vue/core/${name}`, () => {
    tests.itSupportsSystemProps({
      component: createModalContextContainer(component),
      props: {},
      children: true,
      compound: true,
      displayName: name,
      selector,
      variantSelector: selector,
      sizeSelector: selector,
    })
  })
}
