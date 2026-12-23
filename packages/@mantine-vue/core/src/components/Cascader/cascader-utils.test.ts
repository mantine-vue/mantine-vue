// @vitest-environment node

import { describe, expect, it } from 'vitest'
import type { CascaderOption } from './Cascader.types'
import {
  cascaderOptionHasChildren,
  flattenCascaderPaths,
  getCascaderColumns,
  getCascaderPathOptions,
} from './cascader-utils'

const data = [
  {
    value: 'a',
    label: 'A',
    children: [
      { value: 'b', label: 'B', children: [{ value: 'c', label: 'C' }] },
      { value: 'disabled', disabled: true },
    ],
  },
]

describe('Cascader utilities', () => {
  it('resolves columns and selected options', () => {
    expect(getCascaderColumns(data, ['a', 'b', 'c'])).toEqual([
      data,
      data[0].children,
      data[0].children![0].children,
    ])
    expect(getCascaderPathOptions(data, ['a', 'b', 'c']).map((item) => item.value)).toEqual([
      'a',
      'b',
      'c',
    ])
  })

  it('flattens every selectable path and propagates disabled state', () => {
    expect(flattenCascaderPaths(data)).toMatchObject([
      { path: ['a'], leaf: false, disabled: false },
      { path: ['a', 'b'], leaf: false, disabled: false },
      { path: ['a', 'b', 'c'], leaf: true, disabled: false },
      { path: ['a', 'disabled'], leaf: true, disabled: true },
    ])
  })
})

const flattenData: CascaderOption[] = [
  {
    value: 'asia',
    label: 'Asia',
    children: [{ value: 'jp', label: 'Japan', children: [{ value: 'tokyo', label: 'Tokyo' }] }],
  },
  {
    value: 'europe',
    label: 'Europe',
    disabled: true,
    children: [{ value: 'fr', label: 'France' }],
  },
]

describe('@mantine-vue/core/Cascader/flattenCascaderPaths', () => {
  it('flattens every node into a full path from root', () => {
    const paths = flattenCascaderPaths(flattenData).map((flatPath) => flatPath.path)
    expect(paths).toStrictEqual([
      ['asia'],
      ['asia', 'jp'],
      ['asia', 'jp', 'tokyo'],
      ['europe'],
      ['europe', 'fr'],
    ])
  })

  it('marks leaf nodes', () => {
    const leafPaths = flattenCascaderPaths(flattenData)
      .filter((flatPath) => flatPath.leaf)
      .map((flatPath) => flatPath.path.join('/'))
    expect(leafPaths).toStrictEqual(['asia/jp/tokyo', 'europe/fr'])
  })

  it('propagates disabled state from ancestors', () => {
    const disabled = flattenCascaderPaths(flattenData)
      .filter((flatPath) => flatPath.disabled)
      .map((flatPath) => flatPath.path.join('/'))
    expect(disabled).toStrictEqual(['europe', 'europe/fr'])
  })
})

const columnsData: CascaderOption[] = [
  {
    value: 'asia',
    label: 'Asia',
    children: [{ value: 'jp', label: 'Japan', children: [{ value: 'tokyo', label: 'Tokyo' }] }],
  },
  { value: 'europe', label: 'Europe' },
]

describe('@mantine-vue/core/Cascader/getCascaderColumns', () => {
  it('returns the root column for an empty active path', () => {
    const columns = getCascaderColumns(columnsData, [])
    expect(columns).toHaveLength(1)
    expect(columns[0].map((option) => option.value)).toStrictEqual(['asia', 'europe'])
  })

  it('adds one column per highlighted option without expanding the deepest one', () => {
    const columns = getCascaderColumns(columnsData, ['asia', 'jp'])
    expect(columns).toHaveLength(2)
    expect(columns[0].map((option) => option.value)).toStrictEqual(['asia', 'europe'])
    expect(columns[1].map((option) => option.value)).toStrictEqual(['jp'])
  })

  it('does not expand the deepest highlighted option', () => {
    // 'asia' is the deepest highlight – its children column is not shown until it is expanded
    const columns = getCascaderColumns(columnsData, ['asia'])
    expect(columns).toHaveLength(1)
    expect(columns[0].map((option) => option.value)).toStrictEqual(['asia', 'europe'])
  })

  it('detects whether an option has children', () => {
    expect(cascaderOptionHasChildren({ value: 'x' })).toBe(false)
    expect(cascaderOptionHasChildren({ value: 'x', children: [] })).toBe(false)
    expect(cascaderOptionHasChildren({ value: 'x', children: [{ value: 'y' }] })).toBe(true)
  })
})

const pathData: CascaderOption[] = [
  {
    value: 'asia',
    label: 'Asia',
    children: [{ value: 'jp', label: 'Japan', children: [{ value: 'tokyo', label: 'Tokyo' }] }],
  },
  { value: 'europe', label: 'Europe' },
]

describe('@mantine-vue/core/Cascader/getCascaderPathOptions', () => {
  it('returns an empty array for empty or nullish values', () => {
    expect(getCascaderPathOptions(pathData, null)).toStrictEqual([])
    expect(getCascaderPathOptions(pathData, undefined)).toStrictEqual([])
    expect(getCascaderPathOptions(pathData, [])).toStrictEqual([])
  })

  it('resolves a full path to the option chain', () => {
    const options = getCascaderPathOptions(pathData, ['asia', 'jp', 'tokyo'])
    expect(options.map((option) => option.value)).toStrictEqual(['asia', 'jp', 'tokyo'])
  })

  it('returns the options resolved so far when the path is invalid', () => {
    const options = getCascaderPathOptions(pathData, ['asia', 'unknown'])
    expect(options.map((option) => option.value)).toStrictEqual(['asia'])
  })
})
