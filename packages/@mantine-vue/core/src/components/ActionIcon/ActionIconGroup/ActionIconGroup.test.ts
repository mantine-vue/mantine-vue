import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByRole, render, tests } from '@mantine-vue-tests/core'
import { ActionIconGroup } from './ActionIconGroup'

const defaultProps = {}

describe('@mantine-vue/core/ActionIconGroup', () => {
  tests.itSupportsSystemProps({
    component: ActionIconGroup,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'ActionIconGroup',
    stylesApiSelectors: ['group'],
  })

  it('adds data-orientation attribute to root element based on orientation prop', () => {
    render(() => h(ActionIconGroup, { orientation: 'vertical' }))
    expect(getByRole('group').getAttribute('data-orientation')).toBe('vertical')
  })
})
