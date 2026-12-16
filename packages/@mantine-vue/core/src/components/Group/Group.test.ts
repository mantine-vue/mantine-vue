import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { getByText, render, tests } from '@mantine-vue-tests/core'
import { Box } from '../../core'
import { Flex } from '../Flex'
import { Stack } from '../Stack'
import { Group } from './index'

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/Group', () => {
  tests.itFollowsParentChildren({ component: Group })

  tests.itSupportsSystemProps({
    component: Group,
    props: {},
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'Group',
    stylesApiSelectors: ['root'],
  })

  it('sets data-grow attribute based on grow prop', async () => {
    const { rerender } = render(() => h(Group, { grow: true }, () => 'test'))
    expect(getByText('test').hasAttribute('data-grow')).toBe(true)

    await rerender(() => h(Group, null, () => 'test'))
    expect(getByText('test').hasAttribute('data-grow')).toBe(false)
  })

  it('does not render falsy children', () => {
    const { container } = render(() =>
      h(Group, null, () => [undefined, null, false, h('div', { key: '1' })]),
    )
    expect(container.querySelectorAll('.mantine-Group-root > *')).toHaveLength(1)
  })

  it('resolves numeric string spacing props the same way as numbers', () => {
    const scaled = 'calc(0.1875rem * var(--mantine-scale))'

    for (const gap of [3, '3', '3px']) {
      const group = withProvider(Group, { gap }, () => [h('div', '1')])
      expect(group.find('.mantine-Group-root').attributes('style')).toContain(
        `--group-gap: ${scaled}`,
      )

      const stack = withProvider(Stack, { gap })
      expect(stack.find('.mantine-Stack-root').attributes('style')).toContain(
        `--stack-gap: ${scaled}`,
      )

      const flex = withProvider(Flex, { gap })
      expect(flex.find('.mantine-Flex-root').attributes('style')).toContain(`gap: ${scaled}`)
    }

    for (const value of [3, '3']) {
      const box = render(() => h(Box, { m: value, p: value })).wrapper
      const style = box.find('div').attributes('style')
      expect(style).toContain(`margin: ${scaled}`)
      expect(style).toContain(`padding: ${scaled}`)
    }
  })

  it('resolves Stack and Group variables through createVarsResolver', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const stack = withProvider(Stack, { gap: 'xl', align: 'center' })
    expect(stack.find('.mantine-Stack-root').attributes('style')).toContain(
      '--stack-gap: var(--mantine-spacing-xl)',
    )

    const group = withProvider(Group, { grow: true, gap: 'sm' }, () => [
      h('div', '1'),
      h('div', '2'),
    ])
    const node = group.find('.mantine-Group-root')

    expect(node.attributes('data-grow')).toBe('true')
    expect(node.attributes('style')).toContain('--group-gap: var(--mantine-spacing-sm)')
    expect(node.attributes('style')).toContain('--group-child-width')
    expect(warn).not.toHaveBeenCalledWith(
      expect.stringContaining('invoked outside of the render function'),
    )
    warn.mockRestore()
  })

  describe('Vue-specific behavior (forwarded slot)', () => {
    it('does not leak the forwarded slot onto the DOM', () => {
      const { container } = render(() => h(Group, null, () => [h('span', 'a')]))
      expect(container.querySelector('.mantine-Group-root')!.hasAttribute('nodes')).toBe(false)
    })
  })
})
