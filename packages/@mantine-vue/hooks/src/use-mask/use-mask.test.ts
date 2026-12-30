import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatMask, generatePattern, isMaskComplete, unformatMask, useMask } from './use-mask'

function renderHook(options: Parameters<typeof useMask>[0]) {
  let result!: ReturnType<typeof useMask>
  mount(
    defineComponent({
      setup() {
        result = useMask(options)
        return () => null
      },
    }),
  )

  return result
}

describe('@mantine-vue/hooks/use-mask', () => {
  it('returns initial empty state', () => {
    const result = renderHook({ mask: '(999) 999-9999' })

    expect(result.value.value).toBe('')
    expect(result.rawValue.value).toBe('')
    expect(result.isComplete.value).toBe(false)
    expect(typeof result.ref).toBe('function')
    expect(typeof result.reset).toBe('function')
  })

  it('reset clears state and calls onChangeRaw', () => {
    const onChangeRaw = vi.fn()
    const result = renderHook({ mask: '999', onChangeRaw })

    result.reset()
    expect(result.value.value).toBe('')
    expect(result.rawValue.value).toBe('')
    expect(onChangeRaw).toHaveBeenCalledWith('', '')
  })

  it('shows mask when alwaysShowMask is true and input is mounted', () => {
    const input = document.createElement('input')
    const result = renderHook({ mask: '99/99', alwaysShowMask: true, slotChar: '_' })

    result.ref(input)
    expect(input.value).toBe('__/__')
  })

  it('sets aria-invalid when invalid option is true', () => {
    const input = document.createElement('input')
    const result = renderHook({ mask: '999', invalid: true })

    result.ref(input)
    expect(input.getAttribute('aria-invalid')).toBe('true')
  })

  it('does not parse slot placeholders back into the raw value when ref is reattached', () => {
    const input = document.createElement('input')
    const result = renderHook({ mask: '99.08.2026', slotChar: '_' })

    result.ref(input)
    input.dispatchEvent(new FocusEvent('focus'))
    result.ref(input)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '0' }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }))

    expect(input.value).toBe('01.08.2026')
    expect(result.rawValue.value).toBe('01')
  })

  it('resolves the input element from a Mantine input root', () => {
    const root = document.createElement('div')
    const input = document.createElement('input')
    root.appendChild(input)
    const result = renderHook({ mask: '(999) 999-9999' })

    result.ref(root as unknown as HTMLInputElement)
    input.dispatchEvent(new FocusEvent('focus'))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }))

    expect(input.value).toBe('(1__) ___-____')
    expect(result.value.value).toBe('(1__) ___-____')
    expect(result.rawValue.value).toBe('1')
  })

  it('formats and unformats masked values', () => {
    expect(formatMask('1234567890', { mask: '(999) 999-9999' })).toBe('(123) 456-7890')
    expect(formatMask('1a2b3', { mask: '999' })).toBe('123')
    expect(unformatMask('(123) 456-7890', { mask: '(999) 999-9999' })).toBe('1234567890')
  })

  it('checks completion and generates patterns', () => {
    expect(isMaskComplete('(123) 456-7890', { mask: '(999) 999-9999' })).toBe(true)
    expect(isMaskComplete('(123) 456-', { mask: '(999) 999-9999' })).toBe(false)
    expect(generatePattern('full', { mask: '(999)' })).toContain('\\(')
    expect(generatePattern('full-inexact', { mask: '99' })).not.toContain('(')
  })

  it('generates a pattern accepted by the browser v flag for the # token', () => {
    expect(() => new RegExp(generatePattern('full', { mask: '###' }), 'v')).not.toThrow()
  })

  describe('optional literals', () => {
    it.each(['full', 'full-inexact'] as const)(
      'accepts phone numbers with or without a literal-prefixed extension in %s mode',
      (mode) => {
        for (const [mask, prefix] of [
          [' x', ' x'],
          [' \\#', ' #'],
        ]) {
          const pattern = generatePattern(mode, { mask: `(999) 999-9999?${mask}9999` })
          const regex = new RegExp(`^(?:${pattern})$`, 'v')
          const phone = '(123) 456-7890'

          expect(regex.test(phone)).toBe(true)
          expect(regex.test(`${phone}${prefix}12`)).toBe(true)
          expect(regex.test(`${phone}${prefix}1234`)).toBe(true)
          expect(regex.test(`${phone}1234`)).toBe(false)
          expect(regex.test(`${phone}${prefix}abcd`)).toBe(false)
          expect(regex.test('(123) 456-789')).toBe(false)
        }
      },
    )

    it('keeps custom token alternatives after their optional separator', () => {
      const pattern = generatePattern('full-inexact', { mask: '99?-X', tokens: { X: /A|B/ } })
      const regex = new RegExp(`^(?:${pattern})$`, 'v')

      expect(regex.test('12-A')).toBe(true)
      expect(regex.test('12-B')).toBe(true)
      expect(regex.test('12B')).toBe(false)
    })

    it('allows later optional separators to be omitted with the rest of the mask', () => {
      const pattern = generatePattern('full', { mask: '(99)? x99-99' })
      const regex = new RegExp(`^(?:${pattern})$`, 'v')

      expect(regex.test('(12')).toBe(false)
      expect(regex.test('(12)')).toBe(true)
      expect(regex.test('(12) x34')).toBe(true)
      expect(regex.test('(12) x34-56')).toBe(true)
      expect(regex.test('(12)-56')).toBe(false)
    })
  })

  describe('interactions', () => {
    function renderInput(options: Parameters<typeof useMask>[0]) {
      const input = document.createElement('input')
      document.body.append(input)
      const result = renderHook(options)
      result.ref(input)
      return { input, result }
    }

    const type = (input: HTMLInputElement, text: string) => {
      input.focus()
      for (const key of text) {
        input.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
      }
    }

    const paste = (input: HTMLInputElement, text: string) => {
      const event = new Event('paste', { cancelable: true })
      Object.assign(event, { clipboardData: { getData: () => text } })
      input.dispatchEvent(event)
    }

    const change = (input: HTMLInputElement, value: string) => {
      input.value = value
      input.dispatchEvent(new Event('input'))
    }

    afterEach(() => {
      document.body.innerHTML = ''
    })

    it('leaves an untouched optional mask empty on blur', () => {
      const { input, result } = renderInput({ mask: '$?999.99', showMaskOnFocus: false })
      input.focus()
      input.blur()
      expect(input.value).toBe('')
      expect(result.value.value).toBe('')
    })

    it('hides unused extension slots on blur and preserves the extension on refocus', () => {
      const { input, result } = renderInput({ mask: '(999) 999-9999? x9999', autoClear: true })
      type(input, '5551234567')
      expect(input.value).toBe('(555) 123-4567 x____')
      input.blur()
      expect(input.value).toBe('(555) 123-4567')
      expect(result.value.value).toBe('(555) 123-4567')

      input.focus()
      expect(input.value).toBe('(555) 123-4567 x____')
      type(input, '12')
      input.blur()
      expect(input.value).toBe('(555) 123-4567 x12')
      expect(result.value.value).toBe('(555) 123-4567 x12')
      expect(result.rawValue.value).toBe('555123456712')
    })

    it.each([
      ['99? (x99)', '1234', '12 (x34)'],
      ['99?\\#99', '12', '12'],
      ['99/99', '12', '12/'],
    ])('keeps only applicable separators in %s after blur', (mask, digits, expected) => {
      const { input, result } = renderInput({ mask })
      type(input, digits)
      input.blur()
      expect(input.value).toBe(expected)
      expect(result.value.value).toBe(expected)
    })

    it.each(['paste', 'input'])('preserves digits when editing a dynamic mask via %s', (event) => {
      const { input, result } = renderInput({
        mask: '9999 9999 9999 9999',
        modify: (value) => (/^3[47]/.test(value) ? { mask: '9999 999999 99999' } : undefined),
      })
      type(input, '37828224631000')

      if (event === 'paste') {
        paste(input, '5')
      } else {
        change(input, '3782 822463 10005')
      }
      expect(input.value).toBe('3782 822463 10005')
      expect(result.rawValue.value).toBe('378282246310005')
      expect(input.selectionStart).toBe(input.value.length)

      input.select()
      if (event === 'paste') {
        paste(input, '4111111111111111')
      } else {
        change(input, '4111111111111111')
      }
      expect(input.value).toBe('4111 1111 1111 1111')
      expect(result.rawValue.value).toBe('4111111111111111')
    })

    it('excludes a dynamic literal prefix from the pasted raw value', () => {
      const { input, result } = renderInput({
        mask: '999 999 9999',
        modify: (value) => (value.startsWith('7') ? { mask: '+44 9999 999999' } : undefined),
      })
      input.focus()
      paste(input, '7123456789')
      expect(input.value).toBe('+44 7123 456789')
      expect(result.rawValue.value).toBe('7123456789')
    })

    it('ignores pasted separators when choosing a mask by length', () => {
      const { input, result } = renderInput({
        mask: '****-****',
        modify: (value) => (value.length > 8 ? { mask: 'aa9999999' } : undefined),
      })
      input.focus()
      paste(input, '1234-5678')
      expect(result.rawValue.value).toBe('12345678')
    })

    it('keeps autofilled digits matching the slot character', () => {
      const { input, result } = renderInput({ mask: '9999', slotChar: '0' })
      input.focus()
      change(input, '0123')
      expect(result.rawValue.value).toBe('0123')
    })
  })
})
