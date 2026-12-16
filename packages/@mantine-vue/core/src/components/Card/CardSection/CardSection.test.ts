import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, render, tests } from '@mantine-vue-tests/core'
import { Card } from '../Card'
import { CardSection } from './CardSection'

const TestContainer = createContextContainer(CardSection, Card, {})

const defaultProps = {}

describe('@mantine-vue/core/CardSection', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    polymorphic: true,
    children: true,
    displayName: 'CardSection',
    stylesApiSelectors: ['section'],
    compound: true,
    providerName: 'Card',
    selector: '.mantine-Card-section',
    providerStylesApi: false,
  })

  it('sets data-with-border based on withBorder prop', async () => {
    const { container, rerender } = render(() => h(TestContainer, { withBorder: true }))
    expect(container.querySelector('.mantine-Card-section')!.hasAttribute('data-with-border')).toBe(
      true,
    )

    await rerender(() => h(TestContainer, { withBorder: false }))
    expect(container.querySelector('.mantine-Card-section')!.hasAttribute('data-with-border')).toBe(
      false,
    )
  })

  it('sets data-inherit-padding based on inheritPadding prop', async () => {
    const { container, rerender } = render(() => h(TestContainer, { inheritPadding: true }))
    expect(
      container.querySelector('.mantine-Card-section')!.hasAttribute('data-inherit-padding'),
    ).toBe(true)

    await rerender(() => h(TestContainer, { inheritPadding: false }))
    expect(
      container.querySelector('.mantine-Card-section')!.hasAttribute('data-inherit-padding'),
    ).toBe(false)
  })
})
