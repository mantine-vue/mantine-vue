import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Paper } from './Paper'

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/Paper', () => {
  tests.itSupportsSystemProps({
    component: Paper,
    props: {},
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'Paper',
    stylesApiSelectors: ['root'],
  })

  it('sets data-with-border attribute when withBorder props is set', async () => {
    const { container, rerender } = render(() => h(Paper, { withBorder: true }))
    expect(container.querySelector('div')!.hasAttribute('data-with-border')).toBe(true)

    await rerender(() => h(Paper, { withBorder: false }))
    expect(container.querySelector('div')!.hasAttribute('data-with-border')).toBe(false)
  })

  it('resolves Paper variables and border modifier', () => {
    const wrapper = withProvider(Paper, { radius: 'lg', shadow: 'md', withBorder: true })
    const paper = wrapper.find('.mantine-Paper-root')

    expect(paper.attributes('data-with-border')).toBe('true')
    expect(paper.attributes('style')).toContain('--paper-radius: var(--mantine-radius-lg)')
    expect(paper.attributes('style')).toContain('--paper-shadow: var(--mantine-shadow-md)')
  })
})
