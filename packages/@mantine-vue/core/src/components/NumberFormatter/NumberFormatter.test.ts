import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { NumberFormatter, formatNumber } from './NumberFormatter'

function withProvider(component: () => any) {
  return render(component).wrapper
}

describe('@mantine-vue/core/NumberFormatter', () => {
  tests.itHasExtend({ component: NumberFormatter, props: {} })

  it('has correct name', () => {
    expect(NumberFormatter.name).toBe('NumberFormatter')
  })

  it('formats numbers with separators, decimal scale, prefix and suffix', () => {
    expect(
      formatNumber(1000000.5, {
        thousandSeparator: ',',
        decimalScale: 2,
        fixedDecimalScale: true,
        prefix: '$',
        suffix: ' USD',
      }),
    ).toBe('$1,000,000.50 USD')
    expect(formatNumber(100000, { thousandSeparator: ',', thousandsGroupStyle: 'lakh' })).toBe(
      '1,00,000',
    )
  })
  it('renders formatted text and nothing for undefined values', () => {
    const wrapper = withProvider(() =>
      h('div', [
        h(NumberFormatter, { value: 1234, thousandSeparator: ',' }),
        h(NumberFormatter, { value: undefined }),
      ]),
    )

    expect(wrapper.find('span').text()).toBe('1,234')
  })
})
