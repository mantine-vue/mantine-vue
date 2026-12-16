import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Affix } from './index'

const defaultProps = {
  withinPortal: false,
}

describe('@mantine-vue/core/Affix', () => {
  tests.itSupportsSystemProps({
    component: Affix,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'Affix',
    stylesApiSelectors: ['root'],
  })

  it('renders fixed position variables', () => {
    const { container } = render(() =>
      h(
        Affix,
        { position: { top: 'md', left: 12 }, zIndex: 123, withinPortal: false },
        () => 'Affixed',
      ),
    )
    const root = container.querySelector<HTMLElement>('.mantine-Affix-root')!

    expect(root.textContent).toBe('Affixed')
    expect(root.getAttribute('style')).toContain('--affix-z-index: 123')
    expect(root.getAttribute('style')).toContain('--affix-top: var(--mantine-spacing-md)')
    expect(root.getAttribute('style')).toContain(
      '--affix-left: calc(0.75rem * var(--mantine-scale))',
    )
  })
})
