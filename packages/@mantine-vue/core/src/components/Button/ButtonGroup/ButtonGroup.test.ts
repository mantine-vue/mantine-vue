import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByRole, render, tests } from '@mantine-vue-tests/core'
import { ButtonGroup } from './ButtonGroup'

const defaultProps = {}

describe('@mantine-vue/core/ButtonGroup', () => {
  tests.itSupportsSystemProps({
    component: ButtonGroup,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'ButtonGroup',
    stylesApiSelectors: ['group'],
  })

  it('adds data-orientation attribute to root element based on orientation prop', () => {
    render(() => h(ButtonGroup, { orientation: 'vertical' }))
    expect(getByRole('group').getAttribute('data-orientation')).toBe('vertical')
  })
})
