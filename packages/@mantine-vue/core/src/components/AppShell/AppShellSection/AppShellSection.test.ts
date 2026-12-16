import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, render, tests } from '@mantine-vue-tests/core'
import { AppShell } from '../AppShell'
import { AppShellSection } from './AppShellSection'

const TestContainer = createContextContainer(AppShellSection, AppShell, {})

const defaultProps = {}

describe('@mantine-vue/core/AppShellSection', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    polymorphic: true,
    children: true,
    displayName: 'AppShellSection',
    stylesApiSelectors: ['section'],
    selector: '.mantine-AppShell-section',
    stylesApiName: 'AppShell',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: AppShellSection,
    props: defaultProps,
    error: 'AppShell was not found in tree',
  })

  it('sets data-grow attribute based on grow prop', async () => {
    const { container, rerender } = render(() => h(TestContainer, { grow: true }))
    expect(container.querySelector('.mantine-AppShell-section')!.getAttribute('data-grow')).toBe(
      'true',
    )

    await rerender(() => h(TestContainer, { grow: false }))
    expect(container.querySelector('.mantine-AppShell-section')!.hasAttribute('data-grow')).toBe(
      false,
    )
  })
})
