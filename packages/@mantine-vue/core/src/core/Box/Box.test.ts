import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { getByText, render, renderToHtml, tests } from '@mantine-vue-tests/core'
import { Flex } from '../../components/Flex'
import { Grid, GridCol } from '../../components/Grid'
import { SimpleGrid } from '../../components/SimpleGrid'
import { Box } from './Box'

const defaultProps = {}

describe('@mantine-vue/core/Box', () => {
  tests.itSupportsSystemProps({
    component: Box,
    props: defaultProps,
    polymorphic: true,
    children: true,
    withProps: false,
    extend: false,
    classes: false,
    displayName: 'Box',
    providerName: null,
  })

  it('sets data-variant attribute based on variant prop', () => {
    render(() => h(Box, { variant: 'test' }, () => 'test'))
    expect(getByText('test').getAttribute('data-variant')).toBe('test')
  })

  it('sets data-size based on size prop', async () => {
    const { rerender } = render(() => h(Box, { size: 'xs' }, () => 'test'))
    expect(getByText('test').getAttribute('data-size')).toBe('xs')

    await rerender(() => h(Box, { size: '5rem' }, () => 'test'))
    expect(getByText('test').hasAttribute('data-size')).toBe(false)

    await rerender(() => h(Box, { size: 5 }, () => 'test'))
    expect(getByText('test').hasAttribute('data-size')).toBe(false)
  })

  it('supports mod prop', async () => {
    const { rerender } = render(() => h(Box, { mod: { 'data-test': 'test' } }, () => 'test'))
    expect(getByText('test').getAttribute('data-test')).toBe('test')

    await rerender(() =>
      h(
        Box,
        {
          mod: [
            'test',
            { 'data-test-2': 'test-2' },
            [[[[[[{ 'data-test-2': false, 'data-test-3': null }]]]]]],
          ],
        },
        () => 'test',
      ),
    )
    expect(getByText('test').hasAttribute('data-test')).toBe(true)
    expect(getByText('test').getAttribute('data-test-2')).toBe('test-2')
    expect(getByText('test').hasAttribute('data-test-3')).toBe(false)
  })

  describe('Vue-specific behavior', () => {
    it('resolves Box style props without forwarding them as HTML attributes', () => {
      const wrapper = mount(Box, {
        props: {
          bg: 'red.5',
          c: 'blue',
          my: 'xl',
          mx: -8,
          bdrs: 'md',
          fz: 'sm',
          pos: 'relative',
        },
        slots: { default: () => 'My component' },
      })
      const node = wrapper.find('div')
      const style = node.attributes('style')

      expect(style).toContain('background: var(--mantine-color-red-5)')
      expect(style).toContain('color: var(--mantine-color-blue-text)')
      expect(style).toContain('margin-block: var(--mantine-spacing-xl)')
      expect(style).toContain('margin-inline: calc(-0.5rem * var(--mantine-scale))')
      expect(style).toContain('border-radius: var(--mantine-radius-md)')
      expect(style).toContain('font-size: var(--mantine-font-size-sm)')
      expect(style).toContain('position: relative')
      expect(node.attributes('bg')).toBeUndefined()
      expect(node.attributes('my')).toBeUndefined()
    })

    it('generates responsive styles for Box style props', () => {
      const wrapper = mount(Box, {
        props: {
          p: { base: 'sm', md: 'xl' },
          bg: { base: 'red.5', sm: 'blue.6' },
        },
      })
      const node = wrapper.find('div')

      expect(node.classes().some((className) => className.startsWith('mantine-vue-'))).toBe(true)
      expect(wrapper.html()).toContain('padding: var(--mantine-spacing-sm)')
      expect(wrapper.html()).toContain('background: var(--mantine-color-red-5)')
      expect(wrapper.html()).toContain('@media (min-width: 48em)')
      expect(wrapper.html()).toContain('@media (min-width: 62em)')
    })

    it('passes Box children to component prop as a slot function', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const Component = defineComponent({
        setup(_props, { slots }) {
          return () => h('section', slots.default?.())
        },
      })

      try {
        const wrapper = mount(Box, {
          props: { component: Component },
          slots: { default: () => 'Component child' },
        })

        expect(wrapper.find('section').text()).toBe('Component child')
        expect(warn.mock.calls.flat().join('\n')).not.toContain(
          'Non-function value encountered for default slot',
        )
      } finally {
        warn.mockRestore()
      }
    })
  })

  describe('Vue-specific behavior (responsive class names under SSR)', () => {
    const ui = () => [
      h(SimpleGrid, { cols: { base: 1, sm: 2 }, spacing: 'md' }, () => [
        h('div', 'A'),
        h('div', 'B'),
      ]),
      h(Grid, { gap: { base: 'sm', md: 'lg' } }, () =>
        h(GridCol, { span: { base: 12, md: 6 } }, () => 'Column'),
      ),
      h(Flex, { direction: { base: 'column', sm: 'row' } }, () => 'Flex'),
      h(Box, { p: { base: 'sm', md: 'lg' } }, () => 'Box'),
    ]

    function responsiveClassNames(html: string) {
      return html.match(/mantine-vue-[A-Za-z0-9_-]+/g) ?? []
    }

    it('renders the same class names on every server render', async () => {
      const first = await renderToHtml(ui)
      const second = await renderToHtml(ui)

      expect(responsiveClassNames(first).length).toBeGreaterThanOrEqual(4)
      expect(responsiveClassNames(second)).toEqual(responsiveClassNames(first))
    })

    it('renders the same class names on the client as on the server', async () => {
      const server = await renderToHtml(ui)
      const { container } = render(ui, undefined, { env: 'default' } as any)

      expect(responsiveClassNames(container.innerHTML)).toEqual(responsiveClassNames(server))
    })

    it('uses the class name as the selector of the responsive styles', async () => {
      const html = await renderToHtml(ui)
      const [className] = responsiveClassNames(html)

      expect(html).toContain(`.${className}`)
    })
  })
})
