import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Anchor } from './index'

const defaultProps = {}

describe('@mantine-vue/core/Anchor', () => {
  tests.itSupportsSystemProps({
    component: Anchor,
    props: defaultProps,
    polymorphic: true,
    children: true,
    displayName: 'Anchor',
    stylesApiSelectors: ['root'],
  })

  it('sets data-underline attribute based on underline prop', async () => {
    const { container, rerender } = render(() =>
      h(Anchor, { underline: 'always', 'data-test': '' }),
    )
    const anchor = () => container.querySelector('[data-test]')!
    expect(anchor().getAttribute('data-underline')).toBe('always')

    await rerender(() => h(Anchor, { underline: 'hover', 'data-test': '' }))
    expect(anchor().getAttribute('data-underline')).toBe('hover')

    await rerender(() => h(Anchor, { underline: 'never', 'data-test': '' }))
    expect(anchor().getAttribute('data-underline')).toBe('never')

    await rerender(() => h(Anchor, { 'data-test': '' }))
    expect(anchor().getAttribute('data-underline')).toBe('hover')
  })
})
