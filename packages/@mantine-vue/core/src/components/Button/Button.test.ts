import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { render, tests } from '@mantine-vue-tests/core'
import { MantineProvider } from '../../core'
import { Button, ButtonGroup, ButtonGroupSection } from './index'

const defaultProps = {
  leftSection: '$',
  loading: true,
}

const defaultSlots = { default: () => 'test-button' }

function withProvider(
  component: any,
  props: Record<string, any> = {},
  children?: any,
  slots?: Record<string, any>,
) {
  return render(() => h(component, props, slots ?? children)).wrapper
}

describe('@mantine-vue/core/Button', () => {
  tests.itSupportsFocusEvents({
    component: Button,
    props: defaultProps,
    slots: defaultSlots,
  })

  tests.itSupportsSystemProps({
    component: Button,
    props: defaultProps,
    slots: defaultSlots,
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'Button',
    stylesApiSelectors: ['root', 'inner', 'label', 'loader', 'section'],
  })

  it('sets data-loading attribute when loading prop is set to true', async () => {
    const { container, rerender } = render(() => h(Button, { loading: true }))
    expect(container.querySelector('[data-loading]')).not.toBe(null)
    await rerender(() => h(Button, { loading: false }))
    expect(container.querySelector('[data-loading]')).toBe(null)
  })

  it('sets data-disabled attribute when disabled prop is set to true', async () => {
    const { container, rerender } = render(() => h(Button, { disabled: true }))
    expect(container.querySelector('[data-disabled]')).not.toBe(null)
    await rerender(() => h(Button, { disabled: false }))
    expect(container.querySelector('[data-disabled]')).toBe(null)
  })

  it('sets data-disabled attribute when data-disabled prop is set to true', async () => {
    const { container, rerender } = render(() => h(Button, { 'data-disabled': true }))
    expect(container.querySelector('[data-disabled]')).not.toBe(null)
    await rerender(() => h(Button, { 'data-disabled': false }))
    expect(container.querySelector('[data-disabled]')).toBe(null)
  })

  it('sets disabled attribute when disabled prop is set to true', async () => {
    const { container, rerender } = render(() => h(Button, { disabled: true }))
    expect(container.querySelector('button')!.hasAttribute('disabled')).toBe(true)
    await rerender(() => h(Button, { disabled: false }))
    expect(container.querySelector('button')!.hasAttribute('disabled')).toBe(false)
  })

  it('renders given left section', () => {
    const { container } = render(() => h(Button, { leftSection: 'test-lect-section' }))
    expect(
      container.querySelector('.mantine-Button-section[data-position="left"]')!.textContent,
    ).toBe('test-lect-section')
  })

  it('renders given right section', () => {
    const { container } = render(() => h(Button, { rightSection: 'test-right-section' }))
    expect(
      container.querySelector('.mantine-Button-section[data-position="right"]')!.textContent,
    ).toBe('test-right-section')
  })

  it('exposes Button.Group component', () => {
    expect(Button.Group).toBe(ButtonGroup)
    expect(Button.GroupSection).toBe(ButtonGroupSection)
  })

  it('renders variant variables and label content', () => {
    const wrapper = withProvider(
      Button,
      { color: 'red.6', variant: 'outline', size: 'lg', radius: 'sm', justify: 'space-between' },
      () => 'Save',
    )
    const root = wrapper.find('button.mantine-Button-root')

    expect(root.attributes('type')).toBe('button')
    expect(root.attributes('data-variant')).toBe('outline')
    expect(root.attributes('style')).toContain('--button-height: var(--button-height-lg)')
    expect(root.attributes('style')).toContain('--button-padding-x: var(--button-padding-x-lg)')
    expect(root.attributes('style')).toContain('--button-radius: var(--mantine-radius-sm)')
    expect(root.attributes('style')).toContain('--button-color: var(--mantine-color-red-6)')
    expect(root.attributes('style')).toContain(
      '--button-bd: calc(0.0625rem * var(--mantine-scale)) solid var(--mantine-color-red-6)',
    )
    expect(root.attributes('style')).toContain('--button-justify: space-between')
    expect(wrapper.find('.mantine-Button-label').text()).toBe('Save')
  })

  it('forwards native button type', () => {
    const defaultButton = withProvider(Button, {}, () => 'Default')
    const submitButton = withProvider(Button, { type: 'submit' }, () => 'Submit')
    const resetButton = withProvider(Button, { type: 'reset' }, () => 'Reset')

    expect(defaultButton.find('button').attributes('type')).toBe('button')
    expect(submitButton.find('button').attributes('type')).toBe('submit')
    expect(resetButton.find('button').attributes('type')).toBe('reset')
  })

  it('reactively updates variant attributes and styles', async () => {
    const variant = ref<'light' | 'transparent'>('light')
    const wrapper = render(() =>
      h(
        Button,
        { color: 'blue', variant: variant.value },
        () => `Current variant: ${variant.value}`,
      ),
    ).wrapper
    const root = () => wrapper.find('button.mantine-Button-root')

    expect(root().attributes('data-variant')).toBe('light')
    expect(root().attributes('style')).toContain('--button-bg: var(--mantine-color-blue-light)')
    expect(root().text()).toContain('Current variant: light')

    variant.value = 'transparent'
    await nextTick()

    expect(root().attributes('data-variant')).toBe('transparent')
    expect(root().attributes('style')).toContain('--button-bg: transparent')
    expect(root().text()).toContain('Current variant: transparent')
  })

  it('sets disabled and loading attributes through Box mods', () => {
    const wrapper = withProvider(Button, { loading: true }, () => 'Save')
    const root = wrapper.find('button.mantine-Button-root')

    expect(root.attributes('disabled')).toBeDefined()
    expect(root.attributes('data-loading')).toBe('true')
    expect(wrapper.find('.mantine-Button-loader').exists()).toBe(true)
    expect(wrapper.find('.mantine-Loader-root').exists()).toBe(true)
  })

  it('sets data-disabled without forcing native disabled when data-disabled is used', () => {
    const wrapper = withProvider(Button, { 'data-disabled': true }, () => 'Read only')
    const root = wrapper.find('button.mantine-Button-root')

    expect(root.attributes('data-disabled')).toBe('true')
    expect(root.attributes('disabled')).toBeUndefined()
  })

  it('renders left and right sections from props and scoped slots', () => {
    const wrapper = withProvider(
      Button,
      { leftSection: () => h('span', { id: 'left-prop' }, 'L') },
      undefined,
      {
        default: () => 'Save',
        rightSection: () => h('span', { id: 'right-slot' }, 'R'),
      },
    )

    expect(wrapper.find('.mantine-Button-section[data-position="left"]').text()).toBe('L')
    expect(wrapper.find('.mantine-Button-section[data-position="right"]').text()).toBe('R')
    expect(wrapper.find('#left-prop').exists()).toBe(true)
    expect(wrapper.find('#right-slot').exists()).toBe(true)
  })

  it('renders Button group and group section', () => {
    const wrapper = render(() =>
      h(ButtonGroup, { orientation: 'vertical', borderWidth: 2 }, () => [
        h(Button, null, () => 'A'),
        h(ButtonGroupSection, { variant: 'light', color: 'blue.6', size: 'compact-md' }, () => 'B'),
      ]),
    ).wrapper
    const group = wrapper.find('.mantine-ButtonGroup-group')
    const section = wrapper.find('.mantine-ButtonGroupSection-groupSection')

    expect(group.attributes('role')).toBe('group')
    expect(group.attributes('data-orientation')).toBe('vertical')
    expect(group.attributes('style')).toContain(
      '--button-border-width: calc(0.125rem * var(--mantine-scale))',
    )
    expect(section.attributes('style')).toContain(
      '--section-height: var(--section-height-compact-md)',
    )
    expect(section.attributes('style')).toContain(
      '--section-padding-x: var(--section-padding-x-compact-md)',
    )
    expect(section.attributes('style')).toContain('--section-bg: #228be6')
  })

  describe('Vue-specific behavior (polymorphic factory)', () => {
    function withProvider(props: Record<string, any> = {}, children?: any, theme?: any) {
      return mount({
        render: () => h(MantineProvider, { env: 'test', theme }, () => h(Button, props, children)),
      })
    }

    const RouterLinkStub = defineComponent({
      name: 'RouterLinkStub',
      props: { to: { type: String, required: true } },
      setup(props, { attrs, slots }) {
        return () =>
          h('a', { ...attrs, href: props.to, 'data-router-link': 'true' }, slots.default?.())
      },
    })

    it('renders the default root as a button', () => {
      const wrapper = withProvider({}, () => 'Label')
      const root = wrapper.find('.mantine-Button-root')

      expect(root.element.tagName).toBe('BUTTON')
      expect(root.attributes('type')).toBe('button')
      expect(root.text()).toContain('Label')
    })

    it('renders an anchor when component="a"', () => {
      const wrapper = withProvider({ component: 'a', href: '/docs' }, () => 'Documentation')
      const root = wrapper.find('.mantine-Button-root')

      expect(root.element.tagName).toBe('A')
      expect(root.attributes('href')).toBe('/docs')
      // `type` is only added for a real button root
      expect(root.attributes('type')).toBeUndefined()
    })

    it('renders a custom Vue component as the root', () => {
      const wrapper = withProvider(
        { component: RouterLinkStub, to: '/docs' },
        () => 'Documentation',
      )
      const root = wrapper.find('.mantine-Button-root')

      expect(root.attributes('data-router-link')).toBe('true')
      expect(root.attributes('href')).toBe('/docs')
      expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(true)
    })

    it('forwards root attributes and listeners to the selected root', async () => {
      const onClick = vi.fn()
      const wrapper = withProvider({
        component: 'a',
        href: '/docs',
        target: '_blank',
        rel: 'noreferrer',
        id: 'docs-link',
        'aria-label': 'Docs',
        onClick,
      })
      const root = wrapper.find('.mantine-Button-root')

      expect(root.attributes('target')).toBe('_blank')
      expect(root.attributes('rel')).toBe('noreferrer')
      expect(root.attributes('id')).toBe('docs-link')
      expect(root.attributes('aria-label')).toBe('Docs')

      await root.trigger('click')
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('does not leak Mantine props onto the DOM as invalid attributes', () => {
      const wrapper = withProvider({
        component: 'a',
        href: '/docs',
        variant: 'light',
        fullWidth: true,
        loading: false,
        radius: 'md',
        color: 'red.6',
        justify: 'space-between',
        autoContrast: true,
      })
      const root = wrapper.find('.mantine-Button-root')

      for (const leaked of [
        'fullwidth',
        'loading',
        'radius',
        'color',
        'justify',
        'autocontrast',
        'classnames',
        'styles',
        'vars',
        'unstyled',
        'component',
        'rootref',
        'leftsection',
        'rightsection',
      ]) {
        expect(root.attributes(leaked)).toBeUndefined()
      }

      // `variant` is intentionally surfaced as a data attribute, not a bare attribute
      expect(root.attributes('variant')).toBeUndefined()
      expect(root.attributes('data-variant')).toBe('light')
    })

    it('applies style props to the selected root', () => {
      const wrapper = withProvider({ component: 'a', href: '/docs', mt: 'md', bg: 'red.5' })
      const root = wrapper.find('.mantine-Button-root')
      const style = root.attributes('style') ?? ''

      expect(root.element.tagName).toBe('A')
      expect(style).toContain('margin-top: var(--mantine-spacing-md)')
      expect(style).toContain('background: var(--mantine-color-red-5)')
    })

    it('extend() returns the theme component config unchanged', () => {
      const input = { defaultProps: { variant: 'light' as const } }
      expect(Button.extend(input)).toEqual(input)
    })

    it('applies extend() defaults through MantineProvider', () => {
      const wrapper = withProvider({}, () => 'Label', {
        components: {
          Button: Button.extend({
            defaultProps: { variant: 'light' },
            classNames: { root: 'themed-root' },
          }),
        },
      })
      const root = wrapper.find('.mantine-Button-root')

      expect(root.attributes('data-variant')).toBe('light')
      expect(root.classes()).toContain('themed-root')
    })

    it('lets a directly passed prop override an extend() default', () => {
      const wrapper = withProvider({ variant: 'outline' }, () => 'Label', {
        components: { Button: Button.extend({ defaultProps: { variant: 'light' } }) },
      })

      expect(wrapper.find('.mantine-Button-root').attributes('data-variant')).toBe('outline')
    })

    it('withProps() merges fixed props and keeps the polymorphic root', () => {
      const LinkButton = Button.withProps({ component: 'a', variant: 'subtle' })
      const wrapper = mount({
        render: () =>
          h(MantineProvider, { env: 'test' }, () => h(LinkButton, { href: '/docs' }, () => 'Docs')),
      })
      const root = wrapper.find('.mantine-Button-root')

      expect(root.element.tagName).toBe('A')
      expect(root.attributes('href')).toBe('/docs')
      expect(root.attributes('data-variant')).toBe('subtle')
    })

    it('withProps() gives caller props precedence over fixed props', () => {
      const LinkButton = Button.withProps({ component: 'a', variant: 'subtle' })
      const wrapper = mount({
        render: () =>
          h(MantineProvider, { env: 'test' }, () =>
            h(LinkButton, { href: '/docs', variant: 'outline' }, () => 'Docs'),
          ),
      })

      expect(wrapper.find('.mantine-Button-root').attributes('data-variant')).toBe('outline')
    })

    it('withProps() keeps the static API on the returned component', () => {
      const LinkButton = Button.withProps({ component: 'a' })

      expect(typeof LinkButton.extend).toBe('function')
      expect((LinkButton as any).Group).toBeTruthy()
    })

    it('assigns the root DOM node to rootRef, following the selected root', async () => {
      const buttonRef = ref<HTMLButtonElement | null>(null)
      mount({
        render: () =>
          h(MantineProvider, { env: 'test' }, () =>
            h(Button, { rootRef: buttonRef }, () => 'Label'),
          ),
      })
      await nextTick()

      expect(buttonRef.value).toBeInstanceOf(HTMLButtonElement)
      expect(buttonRef.value?.classList.contains('mantine-Button-root')).toBe(true)

      const anchorRef = ref<HTMLAnchorElement | null>(null)
      mount({
        render: () =>
          h(MantineProvider, { env: 'test' }, () =>
            h(Button, { component: 'a', href: '/docs', rootRef: anchorRef }, () => 'Docs'),
          ),
      })
      await nextTick()

      expect(anchorRef.value).toBeInstanceOf(HTMLAnchorElement)
    })

    it('accepts a callback rootRef, which is the template-facing form', async () => {
      const received: (Element | null)[] = []
      mount({
        render: () =>
          h(MantineProvider, { env: 'test' }, () =>
            h(Button, { rootRef: (node: Element | null) => received.push(node) }, () => 'Label'),
          ),
      })
      await nextTick()

      expect(received.at(-1)).toBeInstanceOf(HTMLButtonElement)
    })

    it('exposes the root node as rootElement for ref-based access', async () => {
      const wrapper = withProvider({}, () => 'Label')
      await nextTick()

      const instance = wrapper.findComponent(Button as any)
      expect(instance.vm.rootElement).toBeInstanceOf(HTMLButtonElement)
    })

    it('keeps the slot taking precedence over the equivalent prop', () => {
      const wrapper = withProvider(
        { leftSection: () => h('span', { id: 'from-prop' }, 'P') },
        { default: () => 'Label', leftSection: () => h('span', { id: 'from-slot' }, 'S') },
      )

      expect(wrapper.find('#from-slot').exists()).toBe(true)
      expect(wrapper.find('#from-prop').exists()).toBe(false)
    })

    it('keeps disabled behaviour on a button root and drops it on an anchor root', () => {
      const button = withProvider({ disabled: true })
      expect(button.find('.mantine-Button-root').attributes('disabled')).toBeDefined()
      expect(button.find('.mantine-Button-root').attributes('data-disabled')).toBeDefined()

      const anchor = withProvider({ component: 'a', href: '/docs', loading: true })
      expect(anchor.find('.mantine-Button-root').attributes('data-loading')).toBeDefined()
    })
  })
})
