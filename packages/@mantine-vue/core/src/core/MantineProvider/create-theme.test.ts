// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { createTheme, DEFAULT_THEME, mergeMantineTheme } from '@mantine-vue/core'

describe('@mantine-vue/core/create-theme', () => {
  it('returns the same theme override object', () => {
    const theme = { primaryColor: 'red', headings: { textWrap: 'balance' } } as const
    expect(createTheme(theme)).toBe(theme)
  })

  it('creates an override that can be merged with the default theme', () => {
    const theme = createTheme({ cursorType: 'default', headings: { textWrap: 'balance' } })
    const merged = mergeMantineTheme(DEFAULT_THEME, theme)

    expect(merged.cursorType).toBe('default')
    expect(merged.headings.textWrap).toBe('balance')
    expect(merged.headings.sizes).toStrictEqual(DEFAULT_THEME.headings.sizes)
  })
})
