import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Grid, GridCol } from './index'

const defaultSlots = { default: () => h(Grid.Col, { span: 12 }, () => 'test') }

function withProvider(props: Record<string, any> = {}, children?: any) {
  return render(() => h(Grid, props, children)).wrapper
}

function renderGrid(props: Record<string, any> = {}) {
  return render(() => h(Grid, props, defaultSlots))
}

function rootVar(container: HTMLElement, name: string) {
  return (container.querySelector('.mantine-Grid-root') as HTMLElement).style.getPropertyValue(name)
}

describe('@mantine-vue/core/Grid', () => {
  tests.itSupportsSystemProps({
    component: Grid,
    props: {},
    slots: defaultSlots,
    varsResolver: true,
    children: true,
    displayName: 'Grid',
    stylesApiSelectors: ['root', 'inner', 'col'],
  })

  it('exposes Grid.Col component', () => {
    expect(Grid.Col).toBe(GridCol)
  })

  it('renders container element when type="container" with breakpoints', () => {
    const { container } = renderGrid({
      type: 'container',
      breakpoints: { xs: '100px', sm: '200px', md: '300px', lg: '400px', xl: '500px' },
    })
    expect(container.querySelector('.mantine-Grid-container')).not.toBe(null)
  })

  it('does not render container element with type="media"', () => {
    const { container } = renderGrid({ type: 'media' })
    expect(container.querySelector('.mantine-Grid-container')).toBe(null)
  })

  it('does not render container element when type="container" without breakpoints', () => {
    const { container } = renderGrid({ type: 'container' })
    expect(container.querySelector('.mantine-Grid-container')).toBe(null)
  })

  it('applies justify prop correctly', () => {
    expect(rootVar(renderGrid({ justify: 'center' }).container, '--grid-justify')).toBe('center')
  })

  it('applies align prop correctly', () => {
    expect(rootVar(renderGrid({ align: 'flex-end' }).container, '--grid-align')).toBe('flex-end')
  })

  it('applies overflow prop correctly', () => {
    expect(rootVar(renderGrid({ overflow: 'hidden' }).container, '--grid-overflow')).toBe('hidden')
  })

  it('renders grid variables and column variables', () => {
    const wrapper = withProvider(
      {
        justify: 'center',
        align: 'flex-end',
        overflow: 'hidden',
        gap: { base: 'sm', md: 'lg' },
        columns: 12,
      },
      () => h(GridCol, { span: 6, offset: 3, order: 2, align: 'center' }, () => 'Column'),
    )
    const root = wrapper.find('.mantine-Grid-root')
    const col = wrapper.find('.mantine-Grid-col')
    const styles = wrapper
      .findAll('style[data-mantine-inline-styles="true"]')
      .map((item) => item.html())
      .join('\n')

    expect(root.attributes('style')).toContain('--grid-justify: center')
    expect(root.attributes('style')).toContain('--grid-align: flex-end')
    expect(root.attributes('style')).toContain('--grid-overflow: hidden')
    expect(col.text()).toBe('Column')
    expect(styles).toContain('--grid-gap: var(--mantine-spacing-sm)')
    expect(styles).toContain('@media (min-width: 62em)')
    expect(styles).toContain('--grid-gap: var(--mantine-spacing-lg)')
    expect(col.attributes('style')).toContain(
      '--col-flex-basis: calc(50% - 0.5 * var(--grid-column-gap))',
    )
    expect(col.attributes('style')).toContain(
      '--col-offset: calc(25% + 0.25 * var(--grid-column-gap))',
    )
  })

  it('does not render component-specific inline styles for scalar columns', () => {
    const wrapper = withProvider({}, () =>
      Array.from({ length: 100 }, (_, index) => h(GridCol, { key: index, span: 6 })),
    )
    const styles = wrapper.findAll('style[data-mantine-inline-styles="true"]')

    expect(styles).toHaveLength(1)
    expect(styles[0].text()).not.toContain('--col-flex-basis')
    expect(wrapper.find('.mantine-Grid-col').attributes('style')).toContain(
      '--col-flex-basis: calc(50% - 0.5 * var(--grid-column-gap))',
    )
  })

  it('renders responsive column media styles only when a breakpoint value is present', () => {
    const baseOnly = withProvider({}, () => h(GridCol, { span: { base: 6 } }))
    expect(baseOnly.findAll('style[data-mantine-inline-styles="true"]')).toHaveLength(1)

    const responsive = withProvider({}, () =>
      h(GridCol, { span: { base: 12, sm: 6 }, order: { md: 2 } }),
    )
    const styles = responsive
      .findAll('style[data-mantine-inline-styles="true"]')
      .map((item) => item.text())
      .join('\n')

    expect(responsive.findAll('style[data-mantine-inline-styles="true"]')).toHaveLength(2)
    expect(styles).toContain('@media (min-width: 48em)')
    expect(styles).toContain('--col-flex-basis: calc(50% - 0.5 * var(--grid-column-gap))')
    expect(styles).toContain('@media (min-width: 62em)')
    expect(styles).toContain('--col-order: 2')
  })

  it('does not inline base variables for responsive columns so breakpoints can override them', () => {
    const wrapper = withProvider({}, () => [
      h(GridCol, { span: { base: 12, md: 8 }, style: { display: 'flex' } }),
      h(GridCol, { span: { base: 12, md: 4 } }),
    ])
    const cols = wrapper.findAll('.mantine-Grid-col')
    const styles = wrapper
      .findAll('style[data-mantine-inline-styles="true"]')
      .map((item) => item.text())

    cols.forEach((col) => {
      expect(col.attributes('style') ?? '').not.toContain('--col-flex-basis')
      expect(col.attributes('style') ?? '').not.toContain('--col-max-width')
    })
    expect(cols[0].attributes('style')).toContain('display: flex')

    const firstColClass = cols[0]
      .classes()
      .find((className) => className.startsWith('mantine-vue-v-'))!
    const firstColStyles = styles.find((css) => css.includes(`.${firstColClass}`))!

    // Base rule comes first, then the breakpoint override in the same stylesheet.
    const baseIndex = firstColStyles.indexOf('--col-flex-basis: 100%')
    const mdIndex = firstColStyles.indexOf('@media (min-width: 62em)')
    expect(baseIndex).toBeGreaterThanOrEqual(0)
    expect(mdIndex).toBeGreaterThan(baseIndex)
    expect(firstColStyles.slice(mdIndex)).toContain('--col-flex-basis: calc(66.666')
  })

  it('keeps Styles API and native style overrides above generated base variables', () => {
    const fromStylesApi = withProvider({ styles: { col: { '--col-flex-basis': '40%' } } }, () =>
      h(GridCol, { span: 6 }),
    )
    expect(fromStylesApi.find('.mantine-Grid-col').attributes('style')).toContain(
      '--col-flex-basis: 40%',
    )

    const fromNativeStyle = withProvider({ styles: { col: { '--col-flex-basis': '40%' } } }, () =>
      h(GridCol, { span: 6, style: { '--col-flex-basis': '30%' } }),
    )
    expect(fromNativeStyle.find('.mantine-Grid-col').attributes('style')).toContain(
      '--col-flex-basis: 30%',
    )
  })

  it('renders container wrapper only with container type and breakpoints', () => {
    const noBreakpoints = withProvider({ type: 'container' }, () => h(GridCol, null, () => 'A'))
    expect(noBreakpoints.find('.mantine-Grid-container').exists()).toBe(false)

    const wrapper = withProvider(
      {
        type: 'container',
        breakpoints: { xs: '100px', sm: '200px', md: '300px', lg: '400px', xl: '500px' },
      },
      () => h(GridCol, { span: { base: 12, sm: 6 } }, () => 'A'),
    )
    const styles = wrapper
      .findAll('style[data-mantine-inline-styles="true"]')
      .map((item) => item.html())
      .join('\n')

    expect(wrapper.find('.mantine-Grid-container').exists()).toBe(true)
    expect(styles).toContain('@container mantine-grid (min-width: 200px)')
    expect(styles).toContain('--col-flex-basis: calc(50% - 0.5 * var(--grid-column-gap))')
  })
})
