import { describe, expect, it } from 'vitest'
import {
  createAnnotation,
  eraseInk,
  hitTest,
  matchesFilter,
  resizeAnnotation,
} from '../core/annotations'
import { detectSensitiveText } from '../core/detect'
import { diffLists } from '../core/diff'
import {
  calculateFields,
  evaluateExpression,
  formatDateText,
  formatFieldValue,
  isFieldVisible,
  parseDateText,
  parseNumber,
  validateField,
} from '../core/form-logic'
import { applyMatrix, getPageMatrix, getRotatedBounds, invertMatrix } from '../core/geometry'
import { createFdf, createFormCsv, parseFdf, parseFormJson } from '../core/io/form-data'
import { createXfdf, parseXfdf } from '../core/io/xfdf'
import {
  createLayout,
  getFitZoom,
  getMainPage,
  getSpreadOf,
  getSpreads,
  getVisiblePages,
} from '../core/layout'
import { moveOutlineItem } from '../core/outline'
import { formatPageRange, parsePageRange, splitPages } from '../core/pages'
import { createPdfRolePermissions, isPermitted } from '../core/permissions'
import { createQueue } from '../core/queue'
import { createSearchPattern, findInText } from '../core/search'
import { applyChange, createDocumentState, diffStates } from '../core/state'
import { getSafeFileName, getSafeImage, getSafeUrl } from '../core/utils'
import type { PdfFormField, PdfOutlineItem } from '../types'
import { createField, createPages } from './fixtures'

const find = (text: string, query: string, options = {}) =>
  findInText(text, createSearchPattern(query, options)!, options).map(({ start, end }) =>
    text.slice(start, end),
  )

describe('search', () => {
  it('ignores case, accents and line breaks', () => {
    expect(find('Résumé and RESUME', 'resume')).toEqual(['Résumé', 'RESUME'])
    expect(find('Résumé and resume', 'resume', { matchDiacritics: true })).toEqual(['resume'])
    expect(find('annual\nreport', 'annual report')).toEqual(['annual\nreport'])
    expect(find('Word word', 'word', { caseSensitive: true })).toEqual(['word'])
  })

  it('finds whole words in every script', () => {
    expect(find('art, start, art', 'art', { wholeWord: true })).toHaveLength(2)
    expect(find('كتاب وكتابة كتاب', 'كتاب', { wholeWord: true })).toHaveLength(2)
    expect(find('naïve naïvely', 'naive', { wholeWord: true })).toEqual(['naïve'])
  })

  it('treats special characters as text, and supports patterns', () => {
    expect(find('a+b (c)', 'a+b (c)')).toEqual(['a+b (c)'])
    expect(find('INV-001 INV-22', 'INV-\\d{3}', { regex: true })).toEqual(['INV-001'])
    expect(createSearchPattern('  ')).toBeNull()
  })
})

describe('sensitive information', () => {
  it('finds values that are valid', () => {
    const text =
      'Card 4111 1111 1111 1111, not 4111 1111 1111 1112. IBAN DE89 3704 0044 0532 0130 00 is paid. ' +
      'SSN 078-05-1120, mail jo@example.com, host 192.168.0.1, call +49 30 1234567 on 2026-12-24.'

    expect(detectSensitiveText(text).map(({ kind, text: value }) => [kind, value])).toEqual([
      ['creditCard', '4111 1111 1111 1111'],
      ['iban', 'DE89 3704 0044 0532 0130 00'],
      ['ssn', '078-05-1120'],
      ['email', 'jo@example.com'],
      ['ipAddress', '192.168.0.1'],
      ['phone', '+49 30 1234567'],
    ])
    expect(detectSensitiveText(text, ['email'])).toHaveLength(1)
  })
})

describe('forms', () => {
  it('calculates without running code', () => {
    const values: Record<string, number> = { a: 4, 'net price': 2.5 }
    const run = (text: string) => evaluateExpression(text, (name) => values[name] ?? 0)

    expect(run('{a} * ({net price} + 1) - 2')).toBe(12)
    expect(run('-2 + 3 * 4')).toBe(10)

    for (const text of ['alert(1)', '1 +', 'constructor', '{a}.x', '(1', '1 2', '']) {
      expect(() => run(text)).toThrow(SyntaxError)
    }
  })

  it('calculates fields that depend on each other, and stops at circles', () => {
    const total = (name: string, fields: string[]): PdfFormField =>
      createField({ name, type: 'number', calculation: { type: 'sum', fields } })

    expect(
      calculateFields([total('all', ['sub', 'c']), total('sub', ['a', 'b'])], {
        a: '1',
        b: '2',
        c: '3',
      }),
    ).toEqual({ all: '6', sub: '3' })
    expect(() => calculateFields([total('x', ['y']), total('y', ['x'])], {})).not.toThrow()
  })

  it('reads numbers and dates', () => {
    expect(parseNumber('1,234.50')).toBe(1234.5)
    expect(parseNumber('1.234,50')).toBe(1234.5)
    expect(parseNumber('abc')).toBeNaN()
    expect(parseDateText('24.12.2026', 'dd.mm.yyyy')).toBe('2026-12-24')
    expect(parseDateText('31.02.2026', 'dd.mm.yyyy')).toBeNull()
    expect(formatDateText('2026-12-04', 'm/d/yy')).toBe('12/4/26')
    expect(
      formatFieldValue('1234.5', { type: 'number', decimals: 2, prefix: '$ ' } as never),
    ).toContain('1,234.50')
  })

  it('validates values', () => {
    const field = (settings: Partial<PdfFormField>) => createField({ name: 'field', ...settings })

    expect(validateField(field({ required: true }), '')).toBe('required')
    expect(validateField(field({ validation: { pattern: '\\d+' } }), '12a')).not.toBeNull()
    expect(validateField(field({ validation: { pattern: '\\d+' } }), '12')).toBeNull()
    expect(validateField(field({ validation: { minLength: 3 } }), 'ab')).not.toBeNull()
    expect(() => validateField(field({ validation: { pattern: '(' } }), 'ab')).not.toThrow()
    expect(validateField(field({ type: 'number', validation: { max: 5 } }), '6')).not.toBeNull()
    expect(validateField(field({ type: 'number' }), 'six')).not.toBeNull()
  })

  it('shows fields under a condition', () => {
    const field = createField({
      name: 'reason',
      visibleWhen: { field: 'status', operator: 'equals', value: 'rejected' },
    })

    expect(isFieldVisible(field, { status: 'accepted' })).toBe(false)
    expect(isFieldVisible(field, { status: 'rejected' })).toBe(true)
  })

  it('exchanges values', () => {
    const values = { name: 'Zoë (test) \\', plan: ['a', 'b'], 'group.child': 'x' }

    expect(parseFdf(createFdf(values))).toEqual(values)
    expect(parseFormJson(JSON.stringify(values))).toEqual(values)
    expect(() => parseFormJson('{')).toThrow('not valid JSON')
    // A spreadsheet must not run the value as a formula.
    expect(createFormCsv({ a: '=1+1' })).not.toMatch(/(^|,|\n)"?=1/)
  })
})

describe('XFDF', () => {
  const pages = createPages(2)

  it('keeps annotations and values', () => {
    const highlight = createAnnotation({
      type: 'highlight',
      pageId: 'main:1',
      text: 'A <b> & "c"',
      author: 'Sam',
      rects: [{ x: 10, y: 20, width: 100, height: 12 }],
    })
    const { annotations, values } = parseXfdf(
      createXfdf({ annotations: [highlight], pages, values: { client: 'Contoso' } }),
      pages,
    )

    expect(annotations[0]).toMatchObject({
      type: 'highlight',
      pageId: 'main:1',
      text: 'A <b> & "c"',
      author: 'Sam',
      rects: [{ x: 10, y: 20, width: 100, height: 12 }],
    })
    expect(values).toEqual({ client: 'Contoso' })
  })

  it('rejects other files, and does not expand entities', () => {
    expect(() => parseXfdf('<html></html>', pages)).toThrow('XFDF')
    expect(() => parseXfdf('no xml', pages)).toThrow('XFDF')

    let text = ''

    try {
      text = JSON.stringify(
        parseXfdf(
          '<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><xfdf><fields><field name="a"><value>&e;</value></field></fields></xfdf>',
          pages,
        ),
      )
    } catch {
      // Refusing the file is fine as well.
    }

    expect(text).not.toContain('root:')
  })
})

describe('pages', () => {
  it('reads and writes ranges', () => {
    expect(parsePageRange('1-3, 5', 6)).toEqual([0, 1, 2, 4])
    expect(parsePageRange('', 3)).toEqual([0, 1, 2])
    expect(parsePageRange('9', 3) ?? []).toEqual([])
    expect(parsePageRange('x', 3) ?? []).toEqual([])
    expect(formatPageRange([4, 0, 1, 2])).toBe('1-3, 5')
  })

  it('splits', () => {
    expect(splitPages(5, { every: 2 })).toEqual([[0, 1], [2, 3], [4]])
    expect(splitPages(5, { at: [3] })).toEqual([
      [0, 1, 2],
      [3, 4],
    ])
    expect(splitPages(5, { ranges: ['1', '4-5'] })).toEqual([[0], [3, 4]])
  })

  it('places pages in every layout', () => {
    const base = {
      sizes: Array.from({ length: 5 }, () => ({ width: 100, height: 200 })),
      scale: 1,
      current: 0,
      gap: 10,
      padding: 20,
      viewport: { width: 400, height: 300 },
      rtl: false,
    }
    const single = createLayout({ ...base, spread: 'single', scrollMode: 'vertical' })

    expect(single.pages.map(({ x, y }) => [x, y]).slice(0, 2)).toEqual([
      [150, 20],
      [150, 230],
    ])
    expect(getVisiblePages(single, { left: 0, top: 0, width: 400, height: 100 })).toHaveLength(1)
    expect(getMainPage(single, { left: 0, top: 240, width: 400, height: 300 })).toBe(1)

    const double = createLayout({ ...base, spread: 'double', scrollMode: 'vertical' })
    const rtl = createLayout({ ...base, spread: 'double', scrollMode: 'vertical', rtl: true })

    const getX = ({ pages: list }: typeof double, index: number) =>
      list.find((page) => page.index === index)!.x

    expect(getX(double, 0)).toBeLessThan(getX(double, 1))
    expect(getX(rtl, 0)).toBeGreaterThan(getX(rtl, 1))
    expect(
      createLayout({ ...base, spread: 'single', scrollMode: 'page', current: 3 }).pages,
    ).toMatchObject([{ index: 3 }])
    expect(
      createLayout({ ...base, sizes: [], spread: 'single', scrollMode: 'vertical' }).pages,
    ).toEqual([])
    expect(getSpreads(4, 'cover')).toEqual([[0], [1, 2], [3]])
    expect(getSpreadOf(2, 4, 'cover')).toEqual([1, 2])
    expect(
      getFitZoom('page-fit', [{ width: 96, height: 192 }], { width: 1000, height: 296 }, 0, 20),
    ).toBeCloseTo(1)
  })

  it('converts coordinates of turned pages', () => {
    const box = { x: 10, y: 20, width: 100, height: 200 }

    for (const rotation of [0, 90, 180, 270]) {
      const matrix = getPageMatrix(box, rotation, 1.5)
      const point = applyMatrix(matrix, { x: 30, y: 50 })
      const back = applyMatrix(invertMatrix(matrix), point)

      expect(back.x).toBeCloseTo(30)
      expect(back.y).toBeCloseTo(50)
      expect(point.x).toBeGreaterThanOrEqual(0)
      expect(point.y).toBeGreaterThanOrEqual(0)
    }

    expect(getRotatedBounds({ x: 0, y: 0, width: 10, height: 20 }, 90)).toMatchObject({
      width: 20,
      height: 10,
    })
  })
})

describe('annotations', () => {
  const rectangle = createAnnotation({
    type: 'rectangle',
    pageId: 'p',
    rect: { x: 10, y: 10, width: 100, height: 50 },
  })

  it('finds the outline of shapes without a fill', () => {
    expect(hitTest(rectangle, { x: 10, y: 30 }, 3)).toBe(true)
    expect(hitTest(rectangle, { x: 60, y: 35 }, 3)).toBe(false)
    expect(
      hitTest(
        { ...rectangle, style: { ...rectangle.style, fill: '#ffffff' } },
        { x: 60, y: 35 },
        3,
      ),
    ).toBe(true)
  })

  it('scales points with the shape', () => {
    const line = createAnnotation({
      type: 'line',
      pageId: 'p',
      paths: [
        [
          { x: 0, y: 0 },
          { x: 10, y: 10 },
        ],
      ],
    })
    const { rect, paths } = resizeAnnotation(line, { ...line.rect, width: line.rect.width * 2 })

    expect(rect.width).toBeGreaterThan(line.rect.width)
    expect(paths![0]![1]!.x - paths![0]![0]!.x).toBeGreaterThan(10)
  })

  it('erases a part of a drawing', () => {
    const path = Array.from({ length: 11 }, (_, index) => ({ x: index * 10, y: 0 }))
    const rest = eraseInk([path], { x: 50, y: 0 }, 12)

    expect(rest).toHaveLength(2)
    expect(rest.flat().some(({ x }) => x === 50)).toBe(false)
  })

  it('filters', () => {
    expect(matchesFilter(rectangle, { types: ['line'] })).toBe(false)
    expect(matchesFilter({ ...rectangle, text: 'Check this' }, { query: 'check' } as never)).toBe(
      true,
    )
  })
})

describe('document state', () => {
  it('describes a change so that it can be applied and taken back', () => {
    const before = createDocumentState({ pages: createPages(2), values: { a: '1', b: '2' } })
    const after = createDocumentState({
      ...before,
      pages: before.pages.slice(1),
      values: { b: '3', c: null },
      metadata: { title: 'New' },
    })
    const change = diffStates(before, after)

    expect(change).toEqual({
      pages: after.pages,
      values: { set: { b: '3', c: null }, unset: ['a'] },
      metadata: { title: 'New' },
    })
    expect(applyChange(before, change)).toEqual(after)
    expect(applyChange(after, diffStates(after, before))).toEqual(before)
    expect(diffStates(before, before)).toEqual({})
  })

  it('moves bookmarks', () => {
    const item = (id: string, children: PdfOutlineItem[] = []) =>
      ({ id, title: id, children }) as PdfOutlineItem
    const tree = [item('a'), item('b', [item('c')]), item('d')]
    const ids = (items: PdfOutlineItem[]): string =>
      items.map(({ id, children }) => `${id}${children.length ? `(${ids(children)})` : ''}`).join()

    expect(ids(moveOutlineItem(tree, 'd', 'indent'))).toBe('a,b(c,d)')
    expect(ids(moveOutlineItem(tree, 'c', 'outdent'))).toBe('a,b,c,d')
    expect(ids(moveOutlineItem(tree, 'b', 'up'))).toBe('b(c),a,d')
    expect(ids(moveOutlineItem(tree, 'b', 'remove'))).toBe('a,d')
  })

  it('compares lists', () => {
    const a = 'the quick brown fox jumps'.split(' ')
    const b = 'the slow brown fox jumps high'.split(' ')
    const parts = diffLists(a, b)

    expect(
      parts.filter(({ type }) => type !== 'insert').flatMap(({ from }) => a.slice(...from)),
    ).toEqual(a)
    expect(
      parts.filter(({ type }) => type !== 'delete').flatMap(({ to }) => b.slice(...to)),
    ).toEqual(b)
    expect(
      parts.filter(({ type }) => type === 'insert').flatMap(({ to }) => b.slice(...to)),
    ).toEqual(['slow', 'high'])
  })
})

describe('permissions', () => {
  it('combines the application, the mode and the file', () => {
    expect(isPermitted('print', {})).toBe(true)
    expect(isPermitted('annotate', { readOnly: true })).toBe(false)
    expect(isPermitted('print', { readOnly: true })).toBe(true)
    expect(isPermitted('print', { permissions: { print: false } })).toBe(false)

    const document = {
      print: false,
      copy: false,
      modify: false,
      annotate: false,
      fillForms: true,
      assemble: false,
    }

    expect(isPermitted('fillForms', { document } as never)).toBe(true)
    expect(isPermitted('redact', { document } as never)).toBe(false)
    // An application cannot grant what the file denies.
    expect(isPermitted('print', { document, permissions: { print: true } } as never)).toBe(false)
  })

  it('supports roles that only change their own annotations', () => {
    const permissions = createPdfRolePermissions(
      { reviewer: ['annotate', 'annotation:edit'], admin: '*' },
      () => 'reviewer',
      { ownOnly: true, user: () => ({ id: 'sam', name: 'Sam' }) },
    )
    const annotation = createAnnotation({
      type: 'note',
      pageId: 'p',
      authorId: 'kim',
      rect: { x: 0, y: 0, width: 1, height: 1 },
    })

    expect(isPermitted('annotate', { permissions })).toBe(true)
    expect(isPermitted('redact', { permissions })).toBe(false)
    expect(isPermitted('annotation:edit', { permissions }, annotation)).toBe(false)
    expect(
      isPermitted('annotation:edit', { permissions }, { ...annotation, authorId: 'sam' }),
    ).toBe(true)
  })
})

describe('untrusted input', () => {
  it('only opens links that are safe', () => {
    expect(getSafeUrl('https://example.com/')).toBe('https://example.com/')
    expect(getSafeUrl('mailto:a@example.com')).toBe('mailto:a@example.com')

    const unsafe = [
      // oxlint-disable-next-line no-script-url
      'javascript:alert(1)',
      ' JaVaScRiPt:alert(1)',
      'java\nscript:alert(1)',
      'data:text/html,x',
      'file:///c:/x',
      'vbscript:x',
    ]

    expect(unsafe.filter((url) => getSafeUrl(url) !== null)).toEqual([])
  })

  it('does not load images from the network', () => {
    expect(getSafeImage('https://tracker.example/x.png')).toBeUndefined()
    expect(getSafeImage('data:text/html;base64,AAAA')).toBeUndefined()
    expect(getSafeImage('data:image/png;base64,AAAA')).toBeDefined()
  })

  it('cleans file names', () => {
    expect(getSafeFileName('../../etc/passwd')).toBe('passwd')
    expect(getSafeFileName('..\\a<b>:c.pdf')).toBe('abc.pdf')
    expect(getSafeFileName('...')).toBe('document')
  })
})

it('runs the most important job first, and not those that were cancelled', async () => {
  const queue = createQueue(1)
  const order: string[] = []
  const add = (name: string, priority: number) =>
    queue.add({ priority: () => priority, run: async () => void order.push(name) })

  add('late', 3)
  const cancel = add('cancelled', 2)

  add('soon', 1)
  cancel()
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(order).toEqual(['soon', 'late'])
})
