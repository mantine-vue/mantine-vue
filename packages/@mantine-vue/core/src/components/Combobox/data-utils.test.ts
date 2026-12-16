import { afterEach, describe, expect, it } from 'vitest'
import {
  defaultOptionsFilter,
  getOptionByLabel,
  getOptionsLockup,
  getParsedComboboxData,
  isExternalInputChange,
  movePill,
  validateOptions,
} from './data-utils'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('@mantine-vue/core/Combobox/data-utils', () => {
  it('detects external input changes in documents, iframes and shadow roots', () => {
    const input = document.createElement('input')
    document.body.appendChild(input)
    expect(isExternalInputChange({ currentTarget: input } as any)).toBe(true)
    input.focus()
    expect(isExternalInputChange({ currentTarget: input } as any)).toBe(false)

    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const frameInput = iframe.contentDocument!.createElement('input')
    iframe.contentDocument!.body.appendChild(frameInput)
    frameInput.focus()
    expect(isExternalInputChange({ currentTarget: frameInput } as any)).toBe(false)

    const host = document.createElement('div')
    document.body.appendChild(host)
    const shadowInput = document.createElement('input')
    host.attachShadow({ mode: 'open' }).appendChild(shadowInput)
    shadowInput.focus()
    expect(isExternalInputChange({ currentTarget: shadowInput } as any)).toBe(false)
  })
})

const lockup = getOptionsLockup([
  { value: 'de', label: 'Germany' },
  { value: 'am', label: 'Armenia', disabled: true },
  {
    group: 'Asia',
    items: [
      { value: 'jp', label: 'Japan' },
      { value: 'kr', label: 'South Korea' },
    ],
  },
])

describe('@mantine-vue/core/get-option-by-label', () => {
  it('returns option with the given label', () => {
    expect(getOptionByLabel(lockup, 'Germany')).toStrictEqual({ value: 'de', label: 'Germany' })
  })

  it('returns options that are nested in groups', () => {
    expect(getOptionByLabel(lockup, 'South Korea')).toStrictEqual({
      value: 'kr',
      label: 'South Korea',
    })
  })

  it('ignores label casing and surrounding whitespace', () => {
    expect(getOptionByLabel(lockup, '  gERMANY ')).toStrictEqual({ value: 'de', label: 'Germany' })
  })

  it('returns undefined for disabled options', () => {
    expect(getOptionByLabel(lockup, 'Armenia')).toBeUndefined()
  })

  it('returns undefined if label does not match any option', () => {
    expect(getOptionByLabel(lockup, 'Georgia')).toBeUndefined()
  })

  it('returns undefined when several options share the same label', () => {
    const duplicatesLockup = getOptionsLockup([
      { value: '1', label: 'John Smith' },
      { value: '2', label: 'john smith' },
    ])

    expect(getOptionByLabel(duplicatesLockup, 'John Smith')).toBeUndefined()
  })

  it('returns the only enabled option when its duplicates are disabled', () => {
    const duplicatesLockup = getOptionsLockup([
      { value: '1', label: 'John Smith', disabled: true },
      { value: '2', label: 'John Smith' },
    ])

    expect(getOptionByLabel(duplicatesLockup, 'John Smith')).toStrictEqual({
      value: '2',
      label: 'John Smith',
    })
  })

  it('returns undefined for empty and whitespace only labels', () => {
    expect(getOptionByLabel(lockup, '')).toBeUndefined()
    expect(getOptionByLabel(lockup, '   ')).toBeUndefined()
  })
})

describe('@mantine-vue/core/Combobox/getParsedComboboxData', () => {
  it('returns empty array if data is not provided', () => {
    expect(getParsedComboboxData(undefined)).toStrictEqual([])
    expect(getParsedComboboxData([])).toStrictEqual([])
  })

  it('returns parsed objects data', () => {
    expect(
      getParsedComboboxData([
        { value: 'value', label: 'label' },
        { value: 'value-2', label: 'label-2' },
      ]),
    ).toStrictEqual([
      { value: 'value', label: 'label' },
      { value: 'value-2', label: 'label-2' },
    ])
  })

  it('returns parsed string data', () => {
    expect(getParsedComboboxData(['value', 'value-2'])).toStrictEqual([
      { value: 'value', label: 'value' },
      { value: 'value-2', label: 'value-2' },
    ])
  })

  it('returns parsed groups data', () => {
    expect(
      getParsedComboboxData([
        {
          group: 'group',
          items: [
            { value: 'value', label: 'label' },
            { value: 'value-2', label: 'label-2' },
          ],
        },
      ]),
    ).toStrictEqual([
      {
        group: 'group',
        items: [
          { value: 'value', label: 'label' },
          { value: 'value-2', label: 'label-2' },
        ],
      },
    ])
  })

  it('returns parsed mixed data', () => {
    expect(
      getParsedComboboxData<string>([
        { value: 'value', label: 'label' },
        'value-2',
        {
          group: 'group',
          items: [
            { value: 'value', label: 'label' },
            { value: 'value-2', label: 'label-2' },
          ],
        },
      ]),
    ).toStrictEqual([
      { value: 'value', label: 'label' },
      { value: 'value-2', label: 'value-2' },
      {
        group: 'group',
        items: [
          { value: 'value', label: 'label' },
          { value: 'value-2', label: 'label-2' },
        ],
      },
    ])
  })

  it('parses data with value but without label', () => {
    expect(getParsedComboboxData([{ value: 'value' }])).toStrictEqual([
      { value: 'value', label: 'value', disabled: undefined },
    ])

    expect(getParsedComboboxData([{ value: 'value', disabled: true }])).toStrictEqual([
      { value: 'value', label: 'value', disabled: true },
    ])
  })
})

describe('@mantine-vue/core/Combobox/is-external-input-change', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  type InputChangeEvent = Parameters<typeof isExternalInputChange>[0]

  const createEvent = (input: HTMLInputElement) =>
    ({ currentTarget: input }) as unknown as InputChangeEvent

  it('returns false when the focused input is in the main document', () => {
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    expect(isExternalInputChange(createEvent(input))).toBe(false)
  })

  it('returns true when the input is not focused', () => {
    const input = document.createElement('input')
    document.body.appendChild(input)
    expect(isExternalInputChange(createEvent(input))).toBe(true)
  })

  it('returns false when the focused input is inside an iframe document', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const iframeDocument = iframe.contentDocument!
    const input = iframeDocument.createElement('input')
    iframeDocument.body.appendChild(input)
    input.focus()
    expect(isExternalInputChange(createEvent(input))).toBe(false)
  })
})

const groupedData = [
  { group: 'Europe', items: [{ value: 'Germany', label: 'Germany' }] },
  { group: 'Asia', items: [{ value: 'Japan', label: 'Japan' }] },
]

describe('@mantine-vue/core/default-options-filter', () => {
  it('filters flat options by search', () => {
    const result = defaultOptionsFilter({
      options: [
        { value: 'test-1', label: 'test-1' },
        { value: 'test-2', label: 'test-2' },
      ],
      search: 'test-2',
      limit: Infinity,
    })

    expect(result).toStrictEqual([{ value: 'test-2', label: 'test-2' }])
  })

  it('filters options inside groups', () => {
    const result = defaultOptionsFilter({
      options: groupedData,
      search: 'Germany',
      limit: Infinity,
    })
    expect(result).toStrictEqual([
      { group: 'Europe', items: [{ value: 'Germany', label: 'Germany' }] },
    ])
  })

  it('does not include groups with no matching items', () => {
    const result = defaultOptionsFilter({ options: groupedData, search: 'Jap', limit: Infinity })
    expect(result).toStrictEqual([{ group: 'Asia', items: [{ value: 'Japan', label: 'Japan' }] }])
  })

  it('returns empty array when no options match search', () => {
    const result = defaultOptionsFilter({ options: groupedData, search: 'test-3', limit: Infinity })
    expect(result).toStrictEqual([])
  })
})

describe('@mantine-vue/core/use-pills-reorder/move-pill', () => {
  it('returns the same array when from === to', () => {
    const value = ['a', 'b', 'c']
    expect(movePill(value, 1, 1, 'before')).toBe(value)
    expect(movePill(value, 1, 1, 'after')).toBe(value)
  })

  it('returns the same array for adjacent no-op drops', () => {
    const value = ['a', 'b', 'c']
    expect(movePill(value, 0, 1, 'before')).toBe(value)
    expect(movePill(value, 1, 0, 'after')).toBe(value)
    expect(movePill(value, 1, 2, 'before')).toBe(value)
    expect(movePill(value, 2, 1, 'after')).toBe(value)
  })

  it('moves item forward with position="after"', () => {
    expect(movePill(['a', 'b', 'c', 'd'], 0, 3, 'after')).toEqual(['b', 'c', 'd', 'a'])
    expect(movePill(['a', 'b', 'c', 'd'], 0, 2, 'after')).toEqual(['b', 'c', 'a', 'd'])
  })

  it('moves item forward with position="before"', () => {
    expect(movePill(['a', 'b', 'c', 'd'], 0, 3, 'before')).toEqual(['b', 'c', 'a', 'd'])
    expect(movePill(['a', 'b', 'c', 'd'], 1, 3, 'before')).toEqual(['a', 'c', 'b', 'd'])
  })

  it('moves item backward with position="before"', () => {
    expect(movePill(['a', 'b', 'c', 'd'], 3, 0, 'before')).toEqual(['d', 'a', 'b', 'c'])
    expect(movePill(['a', 'b', 'c', 'd'], 2, 1, 'before')).toEqual(['a', 'c', 'b', 'd'])
  })

  it('moves item backward with position="after"', () => {
    expect(movePill(['a', 'b', 'c', 'd'], 3, 0, 'after')).toEqual(['a', 'd', 'b', 'c'])
    expect(movePill(['a', 'b', 'c', 'd'], 2, 0, 'after')).toEqual(['a', 'c', 'b', 'd'])
  })

  it('does not mutate the input array', () => {
    const original = ['a', 'b', 'c']
    const copy = original.slice()
    movePill(original, 0, 2, 'after')
    expect(original).toEqual(copy)
  })
})

describe('@mantine-vue/core/Combobox/data-utils (moved)', () => {
  it('parses primitive, object, and grouped data and builds a lockup', () => {
    const parsed = getParsedComboboxData([
      'one',
      { value: 'two', disabled: true },
      { group: 'Group', items: [{ value: 'three', label: 'Three' }] },
    ])
    expect(parsed[0]).toEqual({ value: 'one', label: 'one' })
    expect(getOptionsLockup(parsed).three.label).toBe('Three')
  })

  it('filters grouped data with a limit and validates duplicates', () => {
    const parsed = getParsedComboboxData([
      { group: 'Group', items: ['Apple', 'Banana'] },
      'Apricot',
    ])
    const filtered = defaultOptionsFilter({ options: parsed, search: 'ap', limit: 2 })
    expect(getOptionsLockup(filtered)).toHaveProperty('Apple')
    expect(getOptionsLockup(filtered)).toHaveProperty('Apricot')
    expect(() => validateOptions(getParsedComboboxData(['same', 'same']))).toThrow(
      /Duplicate options/,
    )
  })

  it('moves pills without mutating the source', () => {
    const source = ['a', 'b', 'c']
    expect(movePill(source, 0, 2, 'after')).toEqual(['b', 'c', 'a'])
    expect(source).toEqual(['a', 'b', 'c'])
  })
})
