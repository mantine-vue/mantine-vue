import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { UnstyledButton } from './UnstyledButton'

describe('@mantine-vue/core/UnstyledButton', () => {
  tests.itSupportsFocusEvents({
    component: UnstyledButton,
    props: {},
  })

  tests.itSupportsSystemProps({
    component: UnstyledButton,
    props: {},
    polymorphic: true,
    children: true,
    displayName: 'UnstyledButton',
    stylesApiSelectors: ['root'],
  })

  it('adds type="button" to root element if component="button"', () => {
    const { container: buttonContainer } = render(() => h(UnstyledButton, { component: 'button' }))
    expect(buttonContainer.querySelector('button')!.getAttribute('type')).toBe('button')

    const { container: divContainer } = render(() => h(UnstyledButton, { component: 'div' }))
    expect(
      divContainer.querySelector('div.mantine-UnstyledButton-root')!.hasAttribute('type'),
    ).toBe(false)
  })
})
