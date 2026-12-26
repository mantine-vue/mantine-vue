// @vitest-environment node

import { describe, expect, it } from 'vitest'
import {
  candlestickOption,
  cartesianOption,
  heatmapOption,
  radialOption,
  scatterOption,
} from './options'

const grid = (option: ReturnType<typeof cartesianOption>) => option.grid as Record<string, unknown>

describe('@mantine-vue/charts grid options', () => {
  it.each([
    ['cartesian', cartesianOption({ data: [], series: [] }, 'line')],
    ['scatter', scatterOption({ data: [], series: [] })],
    ['candlestick', candlestickOption({ data: [] })],
  ])('uses the ECharts 6 label bounds configuration for %s charts', (_name, option) => {
    expect(grid(option)).toMatchObject({
      outerBoundsMode: 'same',
      outerBoundsContain: 'axisLabel',
    })
    expect(grid(option)).not.toHaveProperty('containLabel')
  })

  it('allows gridProps to override the default label bounds configuration', () => {
    const option = cartesianOption(
      {
        data: [],
        series: [],
        gridProps: { outerBoundsMode: 'none' },
      },
      'line',
    )

    expect(grid(option).outerBoundsMode).toBe('none')
  })
})

const pieSeries = (option: ReturnType<typeof radialOption>) =>
  (option.series as Record<string, unknown>[])[0]

describe('@mantine-vue/charts radial options', () => {
  it('uses the same resolved Mantine color for the palette, segment and legend marker', () => {
    const option = radialOption(
      {
        data: [
          { name: 'First', value: 60, color: 'blue.6' },
          { name: 'Second', value: 40, color: 'teal.6' },
        ],
        withLegend: true,
      },
      true,
    )
    const seriesData = pieSeries(option).data as Record<string, unknown>[]
    const legendData = (option.legend as { data: Record<string, unknown>[] }).data

    expect(option.color).toEqual(['#228be6', '#12b886'])
    expect(seriesData[1]).toMatchObject({
      name: 'Second',
      itemStyle: { color: '#12b886' },
    })
    expect(seriesData[1]).not.toHaveProperty('color')
    expect(legendData[1]).toMatchObject({
      name: 'Second',
      itemStyle: { color: '#12b886' },
    })
  })

  it('does not enable the legend when only labels are enabled', () => {
    const option = radialOption({ data: [], withLabels: true }, true)

    expect(option.legend).toMatchObject({ show: false })
  })

  it('configures outside labels and lines to avoid overlap', () => {
    const option = radialOption(
      { data: [], withLabels: true, withLabelsLine: true, labelsPosition: 'outside' },
      true,
    )

    expect(pieSeries(option)).toMatchObject({
      avoidLabelOverlap: true,
      label: {
        show: true,
        position: 'outside',
        bleedMargin: 5,
        edgeDistance: '8%',
      },
      labelLine: { show: true },
      labelLayout: { hideOverlap: true },
    })
  })

  it('reserves space when outside labels and the legend are enabled', () => {
    const option = radialOption(
      { data: [], withLabels: true, labelsPosition: 'outside', withLegend: true },
      true,
    )

    expect(option.legend).toMatchObject({ show: true, type: 'scroll', bottom: 8 })
    expect(pieSeries(option)).toMatchObject({
      bottom: 56,
      center: ['50%', '50%'],
      radius: ['40%', '65%'],
    })
  })

  it('maps label type, position, end angle and pieProps to ECharts options', () => {
    const option = radialOption({
      data: [],
      withLabels: true,
      labelsPosition: 'inside',
      labelsType: 'percent',
      endAngle: 270,
      pieProps: { clockwise: false },
    })

    expect(pieSeries(option)).toMatchObject({
      endAngle: 270,
      clockwise: false,
      label: { position: 'inside', formatter: '{d}%' },
    })
  })
})

describe('@mantine-vue/charts legend position', () => {
  it('moves the legend to the bottom and reserves grid space', () => {
    const option = cartesianOption(
      { data: [], series: [], withLegend: true, legendProps: { position: 'bottom' } },
      'line',
    )

    expect(option.legend).toMatchObject({ top: 'auto', bottom: 8 })
    expect(option.legend).not.toHaveProperty('position')
    expect(grid(option)).toMatchObject({ top: 16, bottom: 62 })
  })

  it('moves the radial legend to the top', () => {
    const option = radialOption({ data: [], legendProps: { position: 'top' } }, 'pie')

    expect(option.legend).toMatchObject({ top: 8, bottom: 'auto' })
  })

  it('keeps explicit ECharts placement options', () => {
    const option = cartesianOption(
      { data: [], series: [], legendProps: { position: 'bottom', bottom: 24 } },
      'line',
    )

    expect(option.legend).toMatchObject({ bottom: 24 })
  })
})

describe('@mantine-vue/charts heatmap options', () => {
  const data = { '2025-01-05': 1, '2025-03-10': 2 }
  const range = (props: Record<string, unknown>) =>
    (heatmapOption({ data, ...props }).calendar as Record<string, unknown>).range

  it.each(['not-a-date', new Date(NaN)])('falls back to the default range for %s', (invalid) => {
    expect(range({ startDate: invalid })).toEqual(range({}))
    expect(range({ startDate: '2025-01-01', endDate: invalid })).toEqual([
      '2025-01-01',
      '2025-03-10',
    ])
  })

  it('uses valid start and end dates', () => {
    expect(range({ startDate: '2025-01-01', endDate: new Date('2025-04-01') })).toEqual([
      '2025-01-01',
      '2025-04-01',
    ])
  })
})
