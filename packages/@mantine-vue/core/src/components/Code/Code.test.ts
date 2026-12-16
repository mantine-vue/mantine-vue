import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByText, render, tests } from '@mantine-vue-tests/core'
import { Code } from './index'

const defaultProps = {}

describe('@mantine-vue/core/Code', () => {
  tests.itSupportsSystemProps({
    component: Code,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'Code',
    stylesApiSelectors: ['root'],
  })

  it('renders code element for inline code and pre element for block', async () => {
    const { rerender } = render(() => h(Code, defaultProps, () => 'inline-code'))
    expect(getByText('inline-code').nodeName).toBe('CODE')

    await rerender(() => h(Code, { ...defaultProps, block: true }, () => 'block-code'))
    expect(getByText('block-code').nodeName).toBe('PRE')
  })
})
