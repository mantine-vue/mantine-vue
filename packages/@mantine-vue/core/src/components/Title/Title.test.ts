import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Title } from './Title'

const defaultProps = {}

describe('@mantine-vue/core/Title', () => {
  tests.itSupportsSystemProps({
    component: Title,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'Title',
    stylesApiSelectors: ['root'],
  })

  it('sets data-line-clamp attribute based on lineClamp prop', async () => {
    const { container, rerender } = render(() => h(Title, { lineClamp: 3 }))
    const root = () => container.querySelector('.mantine-Title-root')!
    expect(root().hasAttribute('data-line-clamp')).toBe(true)

    await rerender(() => h(Title))
    expect(root().hasAttribute('data-line-clamp')).toBe(false)
  })
})
