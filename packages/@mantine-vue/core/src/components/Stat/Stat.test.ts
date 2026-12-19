import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { render, tests } from '@mantine-vue-tests/core'
import { MantineProvider } from '../../core'
import { Stat } from './index'
import { StatCountdown } from './StatCountdown/StatCountdown'
import { StatDiff } from './StatDiff/StatDiff'
import { StatIcon } from './StatIcon/StatIcon'
import { StatLabel } from './StatLabel/StatLabel'
import { StatValue } from './StatValue/StatValue'

const defaultProps = {
  label: 'Active users',
  value: 92410,
  thousandSeparator: true,
  prefix: '$',
  suffix: 'k',
  diff: 12.4,
  icon: h('span', 'icon'),
}

const stat = (props: Record<string, any> = {}, children?: () => any) =>
  h(Stat, props, children ? { default: children } : undefined)

const query = (container: Element, selector: string) => container.querySelector(selector)

describe('@mantine-vue/core/Stat', () => {
  tests.itSupportsSystemProps({
    component: Stat,
    props: defaultProps,
    size: false,
    displayName: 'Stat',
    stylesApiSelectors: [
      'root',
      'body',
      'icon',
      'label',
      'value',
      'prefix',
      'suffix',
      'diff',
      'diffIcon',
    ],
  })

  it('exposes compound components as static properties', () => {
    expect(Stat.Label).toBe(StatLabel)
    expect(Stat.Value).toBe(StatValue)
    expect(Stat.Diff).toBe(StatDiff)
    expect(Stat.Icon).toBe(StatIcon)
    expect(Stat.Countdown).toBe(StatCountdown)
  })

  it('renders the label and formatted value', () => {
    const { container } = render(
      stat({ label: 'Active users', value: 92410, thousandSeparator: true }),
    )
    expect(query(container, '.mantine-Stat-label')!.textContent).toBe('Active users')
    expect(query(container, '.mantine-Stat-value')!.textContent).toBe('92,410')
  })

  it('applies decimalScale and fixedDecimalScale', () => {
    const { container } = render(stat({ value: 1340.5, decimalScale: 2, fixedDecimalScale: true }))
    expect(query(container, '.mantine-Stat-value')!.textContent).toBe('1340.50')
  })

  it('renders prefix and suffix around the value from props and slots', () => {
    const { container } = render(() => [
      stat({ value: 1340, prefix: '$', suffix: 'USD' }),
      h(
        Stat,
        { value: 1 },
        {
          prefix: () => h('i', { 'data-testid': 'p' }),
          suffix: () => h('i', { 'data-testid': 's' }),
        },
      ),
    ])
    const [first, second] = Array.from(container.querySelectorAll('.mantine-Stat-root'))
    expect(query(first, '.mantine-Stat-prefix')!.textContent).toBe('$')
    expect(query(first, '.mantine-Stat-suffix')!.textContent).toBe('USD')
    expect(query(second, '.mantine-Stat-prefix [data-testid="p"]')).not.toBeNull()
    expect(query(second, '.mantine-Stat-suffix [data-testid="s"]')).not.toBeNull()
  })

  it('renders a custom formatter, overriding number formatting', () => {
    const { container } = render(stat({ value: 1234, formatter: (value: number) => `#${value}` }))
    expect(query(container, '.mantine-Stat-value')!.textContent).toBe('#1234')
  })

  it('renders an up diff indicator for positive values', () => {
    const { container } = render(stat({ value: 100, diff: 12.4 }))
    const diff = query(container, '.mantine-Stat-diff')!
    expect(diff.textContent).toContain('+12.4%')
    expect(diff.getAttribute('data-direction')).toBe('up')
    expect(diff.getAttribute('data-sentiment')).toBe('positive')
    expect(query(container, '.mantine-Stat-diffIcon')).not.toBeNull()
  })

  it('renders a down diff indicator for negative values', () => {
    const { container } = render(stat({ value: 100, diff: -3.2 }))
    const diff = query(container, '.mantine-Stat-diff')!
    expect(diff.textContent).toContain('-3.2%')
    expect(diff.getAttribute('data-direction')).toBe('down')
    expect(diff.getAttribute('data-sentiment')).toBe('negative')
  })

  it.each([
    [5, 'up', 'negative', '+5% increase'],
    [-5, 'down', 'positive', '-5% decrease'],
    [0.04, 'none', 'neutral', '0% no change'],
  ] as const)(
    'colors %s for a lower-is-better metric without changing its direction',
    (value, direction, sentiment, text) => {
      const { container } = render(stat({ diff: value, positiveDirection: 'down' }))
      const diff = query(container, '.mantine-Stat-diff')!
      expect(diff.getAttribute('data-direction')).toBe(direction)
      expect(diff.getAttribute('data-sentiment')).toBe(sentiment)
      expect(diff.textContent).toBe(text)
    },
  )

  it('lets a compound diff override the inherited color while keeping its arrow and label', () => {
    const { container } = render(
      stat({ positiveDirection: 'down' }, () => [
        h(Stat.Diff, { value: 5 }),
        h(Stat.Diff, { value: 5, positiveDirection: 'none' }),
      ]),
    )
    const [inherited, neutral] = Array.from(container.querySelectorAll('.mantine-Stat-diff'))
    expect(inherited.getAttribute('data-sentiment')).toBe('negative')
    expect(neutral.getAttribute('data-sentiment')).toBe('neutral')
    expect(neutral.textContent).toBe('+5% increase')
    expect(neutral.querySelector('svg path')!.getAttribute('d')).toBe(
      inherited.querySelector('svg path')!.getAttribute('d'),
    )
  })

  it('renders a neutral diff without an icon for zero', () => {
    const { container } = render(stat({ value: 100, diff: 0 }))
    expect(query(container, '.mantine-Stat-diff')!.getAttribute('data-direction')).toBe('none')
    expect(query(container, '.mantine-Stat-diffIcon')).toBeNull()
  })

  it('hides the diff icon when withDiffIcon is false', () => {
    const { container } = render(stat({ value: 100, diff: 12, withDiffIcon: false }))
    expect(query(container, '.mantine-Stat-diff')!.textContent).toContain('+12%')
    expect(query(container, '.mantine-Stat-diffIcon')).toBeNull()
  })

  it('formats the diff with a custom diffFormatter', () => {
    const { container } = render(
      stat({ value: 100, diff: 4, diffFormatter: (diff: number) => `${diff} more` }),
    )
    expect(query(container, '.mantine-Stat-diff')!.textContent).toContain('4 more')
  })

  it('rounds the default diff to at most one decimal', () => {
    const { container } = render(() => [stat({ diff: 0.3333 }), stat({ diff: -12 })])
    const [up, down] = Array.from(container.querySelectorAll('.mantine-Stat-diff'))
    expect(up.textContent).toContain('+0.3%')
    expect(down.textContent).toContain('-12%')
  })

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'does not render a diff for the non-finite value %s',
    (diff) => {
      const { container } = render(stat({ value: 100, diff }))
      expect(query(container, '.mantine-Stat-diff')).toBeNull()
    },
  )

  it.each([-0.04, 0.04, 1e-10])(
    'renders the default diff %s that rounds to zero as neutral',
    (diff) => {
      const { container } = render(stat({ value: 100, diff }))
      const node = query(container, '.mantine-Stat-diff')!
      expect(node.getAttribute('data-direction')).toBe('none')
      expect(node.textContent).toBe('0% no change')
      expect(query(container, '.mantine-Stat-diffIcon')).toBeNull()
    },
  )

  it('keeps the direction of a default diff that rounds away from zero', () => {
    const { container } = render(() => [stat({ diff: 0.05 }), stat({ diff: -0.05 })])
    const [up, down] = Array.from(container.querySelectorAll('.mantine-Stat-diff'))
    expect(up.getAttribute('data-direction')).toBe('up')
    expect(up.textContent).toBe('+0.1% increase')
    expect(down.getAttribute('data-direction')).toBe('down')
    expect(down.textContent).toBe('-0.1% decrease')
  })

  it('derives the direction from the raw diff with a custom diffFormatter', () => {
    const { container } = render(
      stat({ value: 100, diff: 0.04, diffFormatter: (diff: number) => `${diff}%` }),
    )
    const node = query(container, '.mantine-Stat-diff')!
    expect(node.getAttribute('data-direction')).toBe('up')
    expect(node.textContent).toBe('0.04% increase')
  })

  it('exposes the diff direction to assistive technologies', () => {
    const { container } = render(
      stat({ value: 100, diff: 5, diffFormatter: (value: number) => `${value}%` }),
    )
    expect(query(container, '.mantine-Stat-diff')!.textContent).toBe('5% increase')
    expect(query(container, '.mantine-Stat-diffIcon')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('announces decrease and no change directions', () => {
    const { container } = render(() => [stat({ diff: -5 }), stat({ diff: 0 })])
    const [down, neutral] = Array.from(container.querySelectorAll('.mantine-Stat-diff'))
    expect(down.textContent).toBe('-5% decrease')
    expect(neutral.textContent).toBe('0% no change')
  })

  it('supports localized direction labels', () => {
    const { container } = render(() => [
      stat({ value: 100, diff: 5, diffLabels: { increase: 'hausse', decrease: 'baisse' } }),
      stat({}, () => h(Stat.Diff, { value: -5, labels: { decrease: 'baisse' } })),
    ])
    const [shorthand, compound] = Array.from(container.querySelectorAll('.mantine-Stat-diff'))
    expect(shorthand.textContent).toBe('+5% hausse')
    expect(compound.textContent).toBe('-5% baisse')
  })

  it('isolates the formatted diff text left-to-right', () => {
    const { container } = render(stat({ value: 100, diff: 12.4 }))
    const bdi = query(container, '.mantine-Stat-diff bdi')!
    expect(bdi.getAttribute('dir')).toBe('ltr')
    expect(bdi.textContent).toBe('+12.4%')
  })

  it('sets explicit dimensions on the diff arrow', () => {
    const { container } = render(stat({ value: 100, diff: 12.4, unstyled: true }))
    const icon = query(container, '.mantine-Stat-diff svg')!
    expect(icon.getAttribute('width')).toBe('1em')
    expect(icon.getAttribute('height')).toBe('1em')
  })

  it('renders Stat.Diff slot content without a direction text when value is not set', () => {
    const { container } = render(stat({}, () => h(Stat.Diff, null, () => 'Custom trend')))
    expect(query(container, '.mantine-Stat-diff')!.textContent).toBe('Custom trend')
  })

  it('does not render a diff when diff is not set', () => {
    const { container } = render(stat({ value: 100 }))
    expect(query(container, '.mantine-Stat-diff')).toBeNull()
  })

  it('animates the value with RollingNumber when animate is set', () => {
    const { container } = render(stat({ value: 100, animate: true }))
    expect(query(container, '.mantine-RollingNumber-root')).not.toBeNull()
  })

  it('renders a Skeleton in place of the value when loading, keeping prefix and suffix', () => {
    const { container } = render(
      stat({ value: 100, prefix: '$', suffix: 'USD', diff: 4, loading: true }),
    )
    const root = query(container, '.mantine-Stat-root')!
    expect(query(container, '.mantine-Skeleton-root')).not.toBeNull()
    expect(query(container, '.mantine-Stat-prefix')!.textContent).toBe('$')
    expect(query(container, '.mantine-Stat-suffix')!.textContent).toBe('USD')
    expect(root.hasAttribute('data-loading')).toBe(true)
    expect(root.getAttribute('aria-busy')).toBe('true')
  })

  it('gives the loading skeleton a hidden placeholder text line', () => {
    const { container } = render(stat({ value: 100, prefix: '$', loading: true }))
    const skeleton = query(container, '.mantine-Stat-value .mantine-Skeleton-root')!
    const placeholder = skeleton.querySelector('[aria-hidden="true"]')
    expect(skeleton.hasAttribute('data-visible')).toBe(true)
    expect(placeholder).not.toBeNull()
    expect(placeholder!.textContent).not.toBe('')
  })

  it('hides the diff while loading and sets aria-busy only when loading', () => {
    const { container } = render(() => [
      stat({ value: 100, diff: 4, loading: true }),
      stat({ value: 100 }),
    ])
    expect(query(container, '.mantine-Stat-diff')).toBeNull()
    expect(container.querySelectorAll('.mantine-Stat-root')[1].hasAttribute('aria-busy')).toBe(
      false,
    )
  })

  it.each(['12k', '01:00:00', 'N/A', '—'])('renders the string value %s verbatim', (value) => {
    const { container } = render(stat({ value, thousandSeparator: true, decimalScale: 2 }))
    expect(query(container, '.mantine-Stat-value')!.textContent).toBe(value)
  })

  it('formats numeric string values with NumberFormatter', () => {
    const { container } = render(stat({ value: '1234.5', thousandSeparator: true }))
    expect(query(container, '.mantine-Stat-value')!.textContent).toBe('1,234.5')
  })

  it.each([Number.NaN, Number.POSITIVE_INFINITY])(
    'renders nothing for the non-finite value %s',
    (value) => {
      const { container } = render(() => [stat({ value }), stat({ value, animate: true })])
      container.querySelectorAll('.mantine-Stat-value').forEach((node) => {
        expect(node.textContent).toBe('')
      })
      expect(query(container, '.mantine-RollingNumber-root')).toBeNull()
    },
  )

  it('passes the raw value to formatter only when value is set', () => {
    const formatter = vi.fn(() => 'formatted')
    const { container } = render(stat({ label: 'Users', formatter }))
    expect(formatter).not.toHaveBeenCalled()
    expect(query(container, '.mantine-Stat-value')).toBeNull()
  })

  it('renders the icon shorthand and slot in the icon slot', () => {
    const { container } = render(() => [
      stat({ value: 100, icon: h('span', { 'data-testid': 'icon' }) }),
      h(Stat, { value: 100 }, { icon: () => h('span', { 'data-testid': 'slot-icon' }) }),
    ])
    expect(query(container, '.mantine-Stat-icon [data-testid="icon"]')).not.toBeNull()
    expect(query(container, '.mantine-Stat-icon [data-testid="slot-icon"]')).not.toBeNull()
  })

  it('renders custom children instead of the shorthand composition', () => {
    const { container } = render(
      stat({ label: 'Ignored', value: 999 }, () => [
        h(Stat.Label, null, () => 'Custom label'),
        h(Stat.Value, null, () => 'Custom value'),
      ]),
    )
    expect(query(container, '.mantine-Stat-label')!.textContent).toBe('Custom label')
    expect(query(container, '.mantine-Stat-value')!.textContent).toBe('Custom value')
    expect(query(container, '.mantine-Stat-root')!.textContent).not.toContain('999')
  })

  it('forwards compound classNames to secondary selectors', () => {
    const { container } = render(
      stat({}, () => [
        h(
          Stat.Value,
          {
            prefix: '$',
            suffix: 'k',
            classNames: { prefix: 'custom-prefix', suffix: 'custom-suffix' },
          },
          () => '1',
        ),
        h(Stat.Diff, { value: 5, classNames: { diffIcon: 'custom-icon' } }),
      ]),
    )
    expect(query(container, '.custom-prefix')!.textContent).toBe('$')
    expect(query(container, '.custom-suffix')!.textContent).toBe('k')
    expect(query(container, '.custom-icon')).not.toBeNull()
  })

  it('distributes a compound icon into the icon slot', () => {
    const { container } = render(
      stat({}, () => [
        h(Stat.Icon, null, () => h('span', { 'data-testid': 'compound-icon' })),
        h(Stat.Label, null, () => 'Revenue'),
        h(Stat.Value, null, () => '1,340'),
      ]),
    )
    const icon = query(container, '.mantine-Stat-icon')!
    const body = query(container, '.mantine-Stat-body')!
    expect(icon.querySelector('[data-testid="compound-icon"]')).not.toBeNull()
    expect(body.querySelector('.mantine-Stat-label')!.textContent).toBe('Revenue')
    expect(body.querySelector('.mantine-Stat-icon')).toBeNull()
  })
})

function getValueText(container: Element) {
  return container.querySelector('.mantine-Stat-value')?.textContent
}

async function advance(ms: number) {
  await vi.advanceTimersByTimeAsync(ms)
  await nextTick()
}

async function sampleValues(container: Element, duration: number, step: number) {
  const samples: { time: number; text: string | null | undefined }[] = []
  for (let time = step; time <= duration; time += step) {
    await advance(step)
    samples.push({ time, text: getValueText(container) })
  }
  return samples
}

function dedupe(values: (string | null | undefined)[]) {
  return values.filter((value, index) => index === 0 || values[index - 1] !== value)
}

const countdown = (props: Record<string, any>) => h(Stat.Countdown, props)

describe('@mantine-vue/core/Stat.Countdown', () => {
  beforeAll(() => {
    vi.useFakeTimers()
  })

  beforeEach(() => {
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.restoreAllMocks()
  })

  afterAll(() => {
    vi.useRealTimers()
  })

  it('renders the remaining time formatted with the format prop', () => {
    const { container } = render(
      countdown({ value: Date.now() + 65 * 1000, format: 'mm:ss', label: 'Sale ends in' }),
    )
    expect(query(container, '.mantine-Stat-label')!.textContent).toBe('Sale ends in')
    expect(getValueText(container)).toBe('01:05')
  })

  it('does not announce every tick', () => {
    const { container } = render(() => [
      countdown({ value: Date.now() + 5000, format: 'mm:ss' }),
      countdown({ value: Date.now() + 5000, format: 'ss.SSS' }),
    ])
    container.querySelectorAll('.mantine-Stat-value').forEach((node) => {
      expect(node.getAttribute('aria-live')).toBe('off')
    })
  })

  it('renders through Stat compound parts', () => {
    const { container } = render(
      countdown({
        value: Date.now() + 5000,
        format: 'ss',
        label: 'Ends in',
        icon: h('span', { 'data-testid': 'icon' }),
        prefix: 'T-',
        suffix: 's',
        size: 'xl',
      }),
    )
    const root = query(container, '.mantine-Stat-root') as HTMLElement
    expect(root.querySelector('.mantine-Stat-icon [data-testid="icon"]')).not.toBeNull()
    expect(root.querySelector('.mantine-Stat-body .mantine-Stat-label')!.textContent).toBe(
      'Ends in',
    )
    expect(root.querySelector('.mantine-Stat-prefix')!.textContent).toBe('T-')
    expect(root.querySelector('.mantine-Stat-suffix')!.textContent).toBe('s')
    expect(root.style.getPropertyValue('--stat-value-fz')).toBe('var(--stat-value-fz-xl)')
  })

  it('resolves size and color from theme Stat default props', () => {
    const { container } = render(countdown({ value: Date.now() + 5000, format: 'ss' }), {
      components: { Stat: { defaultProps: { size: 'xl', color: 'blue' } } },
    })
    const root = query(container, '.mantine-Stat-root') as HTMLElement
    expect(root.style.getPropertyValue('--stat-value-fz')).toBe('var(--stat-value-fz-xl)')
    expect((query(container, '.mantine-Stat-value') as HTMLElement).style.color).toBe(
      'var(--mantine-color-blue-text)',
    )
  })

  it('prefers theme StatCountdown default props over Stat default props', () => {
    const { container } = render(countdown({ value: Date.now() + 5000, format: 'ss' }), {
      components: {
        Stat: { defaultProps: { size: 'xl', color: 'blue' } },
        StatCountdown: { defaultProps: { size: 'xs', color: 'red' } },
      },
    })
    const root = query(container, '.mantine-Stat-root') as HTMLElement
    expect(root.style.getPropertyValue('--stat-value-fz')).toBe('var(--stat-value-fz-xs)')
    expect((query(container, '.mantine-Stat-value') as HTMLElement).style.color).toBe(
      'var(--mantine-color-red-text)',
    )
  })

  it('ticks down and emits finish once when the target is reached', async () => {
    const onFinish = vi.fn()
    const onTick = vi.fn()
    const { container } = render(
      countdown({ value: Date.now() + 3000, format: 'ss', onFinish, onTick }),
    )
    await nextTick()
    expect(getValueText(container)).toBe('03')

    await advance(1000)
    expect(getValueText(container)).toBe('02')

    await advance(3000)
    expect(getValueText(container)).toBe('00')
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(onTick).toHaveBeenCalled()
  })

  it('does not skip a value when a tick fires late', async () => {
    const { container } = render(countdown({ value: Date.now() + 5000, format: 'ss' }))
    await nextTick()
    const initial = getValueText(container)
    const fakeNow = Date.now.bind(Date)
    vi.spyOn(Date, 'now').mockImplementation(() => fakeNow() + 1)

    const samples = (await sampleValues(container, 5100, 50)).map((sample) => sample.text)
    expect(dedupe([initial, ...samples])).toEqual(['05', '04', '03', '02', '01', '00'])
  })

  it('changes the displayed value on the boundaries of the target', async () => {
    const onFinish = vi.fn()
    const { container } = render(countdown({ value: Date.now() + 2400, format: 'ss', onFinish }))
    await nextTick()
    expect(getValueText(container)).toBe('03')
    const samples = await sampleValues(container, 2600, 100)
    const textAt = (time: number) => samples.find((sample) => sample.time === time)?.text

    expect(textAt(300)).toBe('03')
    expect(textAt(400)).toBe('02')
    expect(textAt(1300)).toBe('02')
    expect(textAt(1400)).toBe('01')
    expect(textAt(2300)).toBe('01')
    expect(textAt(2400)).toBe('00')
    expect(onFinish).toHaveBeenCalledTimes(1)
  })

  it('computes the remaining time on the server render', async () => {
    const html = await renderToString(
      createSSRApp({
        render: () =>
          h(MantineProvider, null, () => countdown({ value: Date.now() + 3 * 60 * 60 * 1000 })),
      }),
    )
    expect(html).toContain('03:00:00')
    expect(html).not.toContain('00:00:00')
  })

  it('replaces the server-rendered value with the live remaining time after hydration', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const target = Date.now() + 3 * 60 * 60 * 1000
    const App = () => h(MantineProvider, null, () => countdown({ value: target, format: 'HH:mm' }))

    const container = document.createElement('div')
    container.innerHTML = await renderToString(createSSRApp({ render: App }))
    document.body.appendChild(container)
    expect(getValueText(container)).toBe('03:00')

    vi.setSystemTime(Date.now() + 1.5 * 60 * 60 * 1000)
    const app = createSSRApp({ render: App })
    app.mount(container)
    await nextTick()

    expect(getValueText(container)).toBe('01:30')
    const messages = [...warn.mock.calls, ...error.mock.calls].flat().join('\n')
    expect(messages).not.toContain('mismatch')

    app.unmount()
    container.remove()
  })

  it('does not emit finish again when format changes after the countdown finished', async () => {
    const onFinish = vi.fn()
    const target = Date.now() + 2000
    const format = ref('ss')
    const { container } = render(() => countdown({ value: target, format: format.value, onFinish }))

    await advance(3000)
    expect(onFinish).toHaveBeenCalledTimes(1)

    format.value = 'mm:ss.SSS'
    await nextTick()
    await advance(3000)
    expect(getValueText(container)).toBe('00:00.000')
    expect(onFinish).toHaveBeenCalledTimes(1)
  })

  it('treats an invalid target as finished without emitting events', async () => {
    const onFinish = vi.fn()
    const onTick = vi.fn()
    const { container } = render(countdown({ value: new Date('garbage'), onFinish, onTick }))

    await advance(3000)
    expect(getValueText(container)).toBe('00:00:00')
    expect(onTick).not.toHaveBeenCalled()
    expect(onFinish).not.toHaveBeenCalled()
  })

  it('clears the timer on unmount', async () => {
    const onTick = vi.fn()
    const { unmount } = render(countdown({ value: Date.now() + 5000, onTick }))

    await advance(1000)
    const calls = onTick.mock.calls.length
    unmount()
    await advance(5000)

    expect(onTick).toHaveBeenCalledTimes(calls)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('restarts from the new target when value changes', async () => {
    const value = ref(Date.now() + 5000)
    const { container } = render(() => countdown({ value: value.value, format: 'ss' }))
    await advance(1000)
    expect(getValueText(container)).toBe('04')

    value.value = Date.now() + 30_000
    await nextTick()
    expect(getValueText(container)).toBe('30')

    await advance(1000)
    expect(getValueText(container)).toBe('29')
  })

  it('keeps counting down when the parent re-renders with the same target', async () => {
    const target = Date.now() + 10_000
    const renders = ref(0)
    const Parent = defineComponent(() => () => [
      h('span', renders.value),
      countdown({ value: target, format: 'ss' }),
    ])

    const { container } = render(h(Parent))
    await advance(3000)
    expect(getValueText(container)).toBe('07')

    renders.value += 1
    await nextTick()
    await advance(1000)
    expect(getValueText(container)).toBe('06')
  })

  it('uses a one second period when S appears only inside escaped literals', async () => {
    const onTick = vi.fn()
    render(countdown({ value: Date.now() + 5000, format: '[Sale] mm:ss', onTick }))

    await advance(1000)
    expect(onTick).toHaveBeenCalledTimes(1)
  })

  it('accepts a Date value', () => {
    const { container } = render(
      countdown({ value: new Date(Date.now() + 10 * 1000), format: 'mm:ss' }),
    )
    expect(getValueText(container)).toBe('00:10')
  })
})
