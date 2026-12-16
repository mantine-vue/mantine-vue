import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Highlight } from './index'

const defaultProps = {
  highlight: 't',
}

function withProvider(props: Record<string, any>, text: string) {
  return render(() => h(Highlight, props, () => text)).wrapper
}

describe('@mantine-vue/core/Highlight', () => {
  tests.itSupportsSystemProps({
    component: Highlight,
    props: defaultProps,
    slots: { default: () => 'test' },
    polymorphic: true,
    displayName: 'Highlight',
    stylesApiSelectors: ['root'],
  })

  it('highlights correct value', () => {
    const { container } = render(() => h(Highlight, { highlight: 'he' }, () => 'Hello'))
    expect(container.querySelector('mark')!.textContent).toBe('He')
  })

  describe('per-term colors', () => {
    it('applies custom color to individual terms', () => {
      const { container } = render(() =>
        h(
          Highlight,
          {
            highlight: [
              { text: 'error', color: 'red' },
              { text: 'warning', color: 'yellow' },
            ],
          },
          () => 'error and warning messages',
        ),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(2)
      expect(marks[0].textContent).toBe('error')
      expect(marks[1].textContent).toBe('warning')
    })

    it('highlights multiple terms with custom colors', () => {
      const { container } = render(() =>
        h(
          Highlight,
          {
            highlight: [
              { text: 'foo', color: 'red' },
              { text: 'bar', color: 'blue' },
            ],
          },
          () => 'foo and bar',
        ),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(2)
      expect(marks[0].textContent).toBe('foo')
      expect(marks[1].textContent).toBe('bar')
    })

    it('handles terms without custom color using default', () => {
      const { container } = render(() =>
        h(Highlight, { highlight: [{ text: 'test' }], color: 'blue' }, () => 'This is a test'),
      )

      const mark = container.querySelector('mark')
      expect(mark).not.toBe(null)
      expect(mark?.textContent).toBe('test')
    })

    it('handles case-insensitive color matching', () => {
      const { container } = render(() =>
        h(Highlight, { highlight: [{ text: 'hello', color: 'red' }] }, () => 'Hello HELLO hello'),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(3)
      expect(marks[0].textContent).toBe('Hello')
      expect(marks[1].textContent).toBe('HELLO')
      expect(marks[2].textContent).toBe('hello')
    })

    it('applies custom color to accented matches when accentInsensitive is true', () => {
      const { container } = render(() =>
        h(
          Highlight,
          { highlight: [{ text: 'cafe', color: 'red' }], color: 'yellow' },
          () => 'We visited café and cafe.',
        ),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(2)
      expect(marks[0].textContent).toBe('café')
      expect(marks[1].textContent).toBe('cafe')
      expect(marks[0].getAttribute('style')).toContain('--mantine-color-red')
      expect(marks[1].getAttribute('style')).toContain('--mantine-color-red')
    })

    it('mixes terms with and without colors', () => {
      const { container } = render(() =>
        h(
          Highlight,
          { highlight: [{ text: 'red', color: 'red' }, { text: 'default' }], color: 'yellow' },
          () => 'red and default colors',
        ),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(2)
      expect(marks[0].textContent).toBe('red')
      expect(marks[1].textContent).toBe('default')
    })
  })

  describe('wholeWord option', () => {
    it('matches only whole words when wholeWord is true', () => {
      const { container } = render(() =>
        h(Highlight, { highlight: 'the', wholeWord: true }, () => 'the theme is there'),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(1)
      expect(marks[0].textContent).toBe('the')
    })

    it('matches partial words when wholeWord is false', () => {
      const { container } = render(() =>
        h(Highlight, { highlight: 'the', wholeWord: false }, () => 'the theme is there'),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(3)
    })

    it('works with multiple terms', () => {
      const { container } = render(() =>
        h(
          Highlight,
          { highlight: ['test', 'testing'], wholeWord: true },
          () => 'test testing tested',
        ),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(2)
      expect(marks[0].textContent).toBe('test')
      expect(marks[1].textContent).toBe('testing')
    })
  })

  describe('caseInsensitive option', () => {
    it('matches different casing when caseInsensitive is true', () => {
      const { container } = render(() =>
        h(Highlight, { highlight: 'hello', caseInsensitive: true }, () => 'Hello HELLO hello'),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(3)
      expect(marks[0].textContent).toBe('Hello')
      expect(marks[1].textContent).toBe('HELLO')
      expect(marks[2].textContent).toBe('hello')
    })

    it('does not match different casing when caseInsensitive is false', () => {
      const { container } = render(() =>
        h(Highlight, { highlight: 'hello', caseInsensitive: false }, () => 'Hello HELLO hello'),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(1)
      expect(marks[0].textContent).toBe('hello')
    })
  })

  describe('accentInsensitive option', () => {
    it('matches accented and non-accented text when accentInsensitive is true', () => {
      const { container } = render(() =>
        h(Highlight, { highlight: 'cafe', accentInsensitive: true }, () => 'café cafe CAFÉ CAFE'),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(4)
      expect(marks[0].textContent).toBe('café')
      expect(marks[1].textContent).toBe('cafe')
      expect(marks[2].textContent).toBe('CAFÉ')
      expect(marks[3].textContent).toBe('CAFE')
    })

    it('does not match accented variants when accentInsensitive is false', () => {
      const { container } = render(() =>
        h(Highlight, { highlight: 'cafe', accentInsensitive: false }, () => 'café cafe CAFÉ CAFE'),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(2)
      expect(marks[0].textContent).toBe('cafe')
      expect(marks[1].textContent).toBe('CAFE')
    })

    it('can be combined with caseInsensitive={false}', () => {
      const { container } = render(() =>
        h(
          Highlight,
          { highlight: 'cafe', accentInsensitive: true, caseInsensitive: false },
          () => 'café cafe CAFE',
        ),
      )

      const marks = container.querySelectorAll('mark')
      expect(marks).toHaveLength(2)
      expect(marks[0].textContent).toBe('café')
      expect(marks[1].textContent).toBe('cafe')
    })
  })

  it('adds data-highlight attribute to mark elements', () => {
    const { container } = render(() => h(Highlight, { highlight: 'test' }, () => 'This is a test'))
    const mark = container.querySelector('mark')
    expect(mark!.getAttribute('data-highlight')).toBe('test')
  })

  it('applies highlightStyles to mark elements', () => {
    const { container } = render(() =>
      h(
        Highlight,
        { highlight: 'test', highlightStyles: { fontWeight: 700 } },
        () => 'This is a test',
      ),
    )
    const mark = container.querySelector('mark')
    expect(mark!.style.fontWeight).toBe('700')
  })

  it('supports per-term colors and whole word matching', () => {
    const wrapper = withProvider(
      {
        highlight: [
          { text: 'error', color: 'red' },
          { text: 'warning', color: 'yellow' },
        ],
        wholeWord: true,
      },
      'error warning errored',
    )
    const marks = wrapper.findAll('mark')

    expect(marks.map((mark) => mark.text())).toEqual(['error', 'warning'])
    expect(marks[0].attributes('style')).toContain('--mark-bg-light: var(--mantine-color-red-2)')
  })
})
