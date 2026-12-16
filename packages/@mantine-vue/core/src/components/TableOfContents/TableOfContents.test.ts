import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { TableOfContents } from './TableOfContents'

const defaultProps = {}

describe('@mantine-vue/core/TableOfContents', () => {
  tests.itSupportsSystemProps({
    component: TableOfContents,
    props: defaultProps,
    varsResolver: true,
    displayName: 'TableOfContents',
    stylesApiSelectors: ['root'],
  })

  describe('Vue-specific behavior', () => {
    function withProvider(fn: () => any, _attach = false) {
      return render(fn).wrapper
    }

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('renders initial data with depth offsets and custom controls', () => {
      const wrapper = withProvider(() =>
        h(TableOfContents, {
          initialData: [
            { depth: 1, value: 'Introduction', id: 'intro' },
            { depth: 3, value: 'Details', id: 'details' },
          ],
          minDepthToOffset: 1,
          depthOffset: 16,
          getControlProps: ({ data, active }: any) => ({
            children: `${data.value}${active ? ' active' : ''}`,
            'data-heading-id': data.id,
          }),
        }),
      )

      const controls = wrapper.findAll('.mantine-TableOfContents-control')
      expect(controls).toHaveLength(2)
      expect(controls[0].text()).toBe('Introduction')
      expect(controls[1].attributes('data-heading-id')).toBe('details')
      expect(controls[1].attributes('style')).toContain('--depth-offset: 2')
      expect(wrapper.find('.mantine-TableOfContents-root').attributes('style')).toContain(
        '--toc-depth-offset: calc(1rem * var(--mantine-scale))',
      )
    })
    it('discovers headings, tracks the closest heading, and exposes reinitialize', async () => {
      const reinitialize = ref<(() => void) | null>(null)
      const getRect = (y: number) =>
        ({ y, top: y, bottom: y + 20, width: 100, height: 20 }) as DOMRect
      const wrapper = withProvider(
        () =>
          h('div', [
            h(
              'h2',
              {
                id: 'first',
                ref: (node: any) =>
                  node && vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(getRect(-10)),
              },
              'First',
            ),
            h(
              'h3',
              {
                id: 'second',
                ref: (node: any) =>
                  node && vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(getRect(120)),
              },
              'Second',
            ),
            h(TableOfContents, { reinitializeRef: reinitialize, scrollSpyOptions: { offset: 0 } }),
          ]),
        true,
      )
      await nextTick()

      expect(wrapper.findAll('.mantine-TableOfContents-control')).toHaveLength(2)
      expect(wrapper.find('.mantine-TableOfContents-control[data-active]').text()).toBe('First')
      expect(reinitialize.value).toBeTypeOf('function')
    })
  })
})
