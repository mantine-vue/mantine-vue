import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MantineProvider } from '../../core'
import { PhoneInput } from '../PhoneInput'

const wrappers: VueWrapper[] = []

function render(props: Record<string, any> = {}) {
  const wrapper = mount(MantineProvider, {
    props: { env: 'test' },
    slots: { default: () => h(PhoneInput, { defaultCountry: 'us', ...props }) },
    attachTo: document.body,
  })
  wrappers.push(wrapper)
  return wrapper
}

afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ''
})

const flush = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

const input = () => document.querySelector<HTMLInputElement>('input[type="tel"]')!
const countryButton = () => document.querySelector<HTMLButtonElement>('button[aria-haspopup]')!

async function typeValue(value: string) {
  const element = input()
  element.focus()
  element.value = value
  element.setSelectionRange(value.length, value.length)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

describe('@mantine-vue/core/PhoneInput', () => {
  it('renders input with type="tel"', () => {
    render()
    expect(input()).toBeTruthy()
  })

  it('renders default country in the country button', () => {
    render({ defaultCountry: 'gb' })
    expect(countryButton().getAttribute('aria-label')).toBe('United Kingdom')
    expect(countryButton().textContent).toContain('GB')
  })

  it('renders select country label when no country is selected', () => {
    render({ defaultCountry: undefined, selectCountryLabel: 'Pick a country' })
    expect(countryButton().getAttribute('aria-label')).toBe('Pick a country')
  })

  it('works as uncontrolled with defaultValue and infers country from it', () => {
    render({ defaultCountry: 'gb', defaultValue: '+12025551234' })
    expect(input().value).toBe('+1 (202) 555-1234')
    expect(countryButton().textContent).toContain('US')
  })

  it('emits raw and formatted values', async () => {
    const onChange = vi.fn()
    const onUpdate = vi.fn()
    render({ onChange, 'onUpdate:modelValue': onUpdate })
    await typeValue('+1 2025551234')
    expect(onChange).toHaveBeenLastCalledWith('+12025551234', {
      formattedValue: '+1 (202) 555-1234',
      country: expect.objectContaining({ iso2: 'us', dialCode: '1' }),
    })
    expect(onUpdate).toHaveBeenLastCalledWith('+12025551234')
    expect(input().value).toBe('+1 (202) 555-1234')
  })

  it('supports controlled value', async () => {
    const value = ref('+12025551234')
    const wrapper = mount(MantineProvider, {
      props: { env: 'test' },
      slots: { default: () => h(PhoneInput, { modelValue: value.value }) },
      attachTo: document.body,
    })
    wrappers.push(wrapper)
    expect(input().value).toBe('+1 (202) 555-1234')
    value.value = '+442071234567'
    await flush()
    expect(countryButton().textContent).toContain('GB')
  })

  it('opens dropdown on country button click and selects country', async () => {
    const onCountryChange = vi.fn()
    render({ onlyCountries: ['us', 'gb'], onCountryChange })
    expect(countryButton().getAttribute('aria-expanded')).toBe('false')
    countryButton().click()
    await flush()
    const options = document.querySelectorAll<HTMLElement>('[role="option"]')
    expect(countryButton().getAttribute('aria-expanded')).toBe('true')
    expect(options).toHaveLength(2)
    options[1].click()
    await flush()
    expect(countryButton().textContent).toContain('GB')
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'gb' }))
    expect(input().value).toBe('+44 ')
  })

  it('excludes countries and shows preferred countries first', async () => {
    render({ excludeCountries: ['gb'], preferredCountries: ['de', 'fr'] })
    countryButton().click()
    await flush()
    const options = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))
    expect(options[0].textContent).toContain('Germany')
    expect(options[1].textContent).toContain('France')
    expect(options.some((option) => option.textContent?.includes('United Kingdom'))).toBe(false)
  })

  it('filters countries with search and getCountryLabel', async () => {
    render({
      onlyCountries: ['us', 'de'],
      getCountryLabel: (country: any) => (country.iso2 === 'de' ? 'Deutschland' : country.name),
    })
    countryButton().click()
    await flush()
    const search = document.querySelector<HTMLInputElement>(
      'input[placeholder="Search countries"]',
    )!
    search.value = 'deutsch'
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    const options = document.querySelectorAll('[role="option"]')
    expect(options).toHaveLength(1)
    expect(options[0].textContent).toContain('Germany')
  })

  it('hides search when searchable is false', async () => {
    render({ searchable: false })
    countryButton().click()
    await flush()
    expect(document.querySelector('input[placeholder="Search countries"]')).toBeNull()
  })

  it('disables country button when disabled or readOnly', () => {
    render({ disabled: true })
    expect(countryButton().disabled).toBe(true)
    wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
    render({ readOnly: true })
    expect(countryButton().disabled).toBe(true)
  })

  it('auto-detects country from typed dial code when withCountryAutoDetect is set', async () => {
    const onCountryChange = vi.fn()
    render({ withCountryAutoDetect: true, onCountryChange })
    await typeValue('+44 2071234567')
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'gb' }))
    expect(countryButton().textContent).toContain('GB')
  })

  it('does not display dial code prefix when international is false', async () => {
    const onChange = vi.fn()
    render({ international: false, onChange })
    await typeValue('2025551234')
    expect(onChange).toHaveBeenLastCalledWith('+12025551234', expect.anything())
    expect(input().value).toBe('(202) 555-1234')
  })

  it('emits an empty value when input is cleared', async () => {
    const onChange = vi.fn()
    render({ defaultValue: '+12025551234', onChange })
    await typeValue('')
    expect(onChange).toHaveBeenLastCalledWith('', {
      formattedValue: '',
      country: expect.objectContaining({ iso2: 'us' }),
    })
    expect(input().value).toBe('')
  })

  it('clamps raw value to mask length', async () => {
    const onChange = vi.fn()
    render({ onChange })
    await typeValue('+1 202555123456789')
    expect(onChange).toHaveBeenLastCalledWith('+12025551234', expect.anything())
  })

  it('renders custom flags and options', async () => {
    render({
      onlyCountries: ['us'],
      renderFlag: (country: any) => h('i', { 'data-flag': country?.iso2 ?? 'none' }),
    })
    expect(countryButton().querySelector('[data-flag="us"]')).toBeTruthy()
    countryButton().click()
    await flush()
    expect(document.querySelector('[role="option"] [data-flag="us"]')).toBeTruthy()
  })

  it('renders chevron when withChevron is set', () => {
    render({ withChevron: true })
    expect(countryButton().querySelector('[data-combobox-chevron]')).toBeTruthy()
  })

  it('emits dropdown open and close events', async () => {
    const onDropdownOpen = vi.fn()
    const onDropdownClose = vi.fn()
    render({ onDropdownOpen, onDropdownClose })
    countryButton().click()
    await flush()
    expect(onDropdownOpen).toHaveBeenCalledTimes(1)
    countryButton().click()
    await flush()
    expect(onDropdownClose).toHaveBeenCalledTimes(1)
  })

  it('renders nothing found message', async () => {
    render({ nothingFoundMessage: 'Nothing found' })
    countryButton().click()
    await flush()
    const search = document.querySelector<HTMLInputElement>(
      'input[placeholder="Search countries"]',
    )!
    search.value = 'zzzz'
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(document.body.textContent).toContain('Nothing found')
  })
  it('normalizes pasted national numbers with trunk prefixes', async () => {
    const onChange = vi.fn()
    render({ defaultCountry: 'ru', onChange })
    await typeValue('8 (999) 123-45-67')
    expect(onChange).toHaveBeenLastCalledWith(
      '+79991234567',
      expect.objectContaining({ formattedValue: '+7 (999) 123-45-67' }),
    )
  })

  it('normalizes a zero-prefix national number', async () => {
    const onChange = vi.fn()
    render({ defaultCountry: 'gb', onChange })
    await typeValue('020 7946 0958')
    expect(onChange).toHaveBeenLastCalledWith(
      '+442079460958',
      expect.objectContaining({ formattedValue: '+44 2079 460958' }),
    )
  })

  it('preserves pasted national prefixes when nationalPrefixBehavior is preserve', async () => {
    const onChange = vi.fn()
    render({ defaultCountry: 'ru', nationalPrefixBehavior: 'preserve', onChange })
    await typeValue('8999')
    expect(onChange).toHaveBeenLastCalledWith('+78999', expect.anything())
  })

  it('keeps national digits with auto-detection enabled in strip mode', async () => {
    const onChange = vi.fn()
    render({
      defaultCountry: 'ru',
      withCountryAutoDetect: true,
      nationalPrefixBehavior: 'strip',
      onChange,
    })
    await typeValue('9121234567')
    expect(onChange).toHaveBeenLastCalledWith(
      '+79121234567',
      expect.objectContaining({ country: expect.objectContaining({ iso2: 'ru' }) }),
    )
  })

  it('keeps the selected country for national input with auto-detection enabled', async () => {
    const onChange = vi.fn()
    render({ international: false, withCountryAutoDetect: true, onChange })
    await typeValue('2025551234')
    expect(onChange).toHaveBeenLastCalledWith(
      '+12025551234',
      expect.objectContaining({ country: expect.objectContaining({ iso2: 'us' }) }),
    )
  })

  it('uses resolveCountry to choose among countries sharing a dial code', () => {
    const resolveCountry = vi.fn(() => 'kz')
    render({
      defaultCountry: undefined,
      defaultValue: '+79991234567',
      resolveCountry,
      onlyCountries: ['ru', 'kz'],
    })
    expect(countryButton().getAttribute('aria-label')).toBe('Kazakhstan')
    expect(resolveCountry).toHaveBeenCalledWith(
      '+79991234567',
      expect.arrayContaining([
        expect.objectContaining({ iso2: 'ru' }),
        expect.objectContaining({ iso2: 'kz' }),
      ]),
    )
  })

  it('uses the default detection when resolveCountry returns undefined', () => {
    render({
      defaultCountry: undefined,
      defaultValue: '+79991234567',
      resolveCountry: () => undefined,
      onlyCountries: ['ru', 'kz'],
    })
    expect(countryButton().getAttribute('aria-label')).toBe('Russia')
  })

  it('moves the selection over formatting characters on Backspace', async () => {
    render({ defaultCountry: 'by', defaultValue: '+3755' })
    const element = input()
    element.focus()
    expect(element.value).toBe('+375 (5')
    element.setSelectionRange(6, 6)
    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
    expect(element.selectionStart).toBe(3)
    expect(element.selectionEnd).toBe(6)
  })

  it('respects deletion prevented by keydown listeners', async () => {
    const onChange = vi.fn()
    render({
      defaultCountry: 'by',
      defaultValue: '+3755',
      onChange,
      onKeydown: (event: KeyboardEvent) => event.preventDefault(),
    })
    const element = input()
    element.focus()
    element.setSelectionRange(4, 4)
    element.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }),
    )
    expect(element.selectionStart).toBe(4)
    expect(element.selectionEnd).toBe(4)
    expect(onChange).not.toHaveBeenCalled()
  })

  describe('extensions', () => {
    it('formats an uncontrolled default value with an extension', () => {
      render({ withExtension: true, defaultValue: '+12025551234x1234' })
      expect(input().value).toBe('+1 (202) 555-1234 x1234')
      expect(input().getAttribute('inputmode')).toBe('text')
    })

    it('updates the extension from controlled props', async () => {
      const value = ref('+12025551234x1234')
      const wrapper = mount(MantineProvider, {
        props: { env: 'test' },
        slots: {
          default: () => h(PhoneInput, { withExtension: true, modelValue: value.value }),
        },
        attachTo: document.body,
      })
      wrappers.push(wrapper)
      value.value = '+12025551234x009'
      await flush()
      expect(input().value).toBe('+1 (202) 555-1234 x009')
      value.value = '+12025551234'
      await flush()
      expect(input().value).toBe('+1 (202) 555-1234')
    })

    it('emits extension digits in change details', async () => {
      const onChange = vi.fn()
      render({ withExtension: true, onChange })
      await typeValue('+1 (202) 555-1234 x12')
      expect(onChange).toHaveBeenLastCalledWith('+12025551234x12', {
        formattedValue: '+1 (202) 555-1234 x12',
        country: expect.objectContaining({ iso2: 'us' }),
        extension: '12',
      })
    })

    it('supports an extension when the country is unknown', async () => {
      const onChange = vi.fn()
      render({ defaultCountry: undefined, withExtension: true, onChange })
      await typeValue('+999x1234')
      expect(input().value).toBe('+999 x1234')
      expect(onChange).toHaveBeenLastCalledWith('+999x1234', {
        formattedValue: '+999 x1234',
        country: null,
        extension: '1234',
      })
    })

    it('does not enable extensions by default', async () => {
      const onChange = vi.fn()
      render({ defaultValue: '+12025551234', onChange })
      await typeValue('+1 (202) 555-1234x1234')
      expect(input().value).toBe('+1 (202) 555-1234')
      expect(onChange).toHaveBeenLastCalledWith('+12025551234', {
        formattedValue: '+1 (202) 555-1234',
        country: expect.objectContaining({ iso2: 'us' }),
      })
    })
  })

  it.each([true, false])(
    'toggles the country dropdown once per click (searchable=%s)',
    async (searchable) => {
      const onDropdownOpen = vi.fn()
      const onDropdownClose = vi.fn()
      render({
        searchable,
        comboboxProps: { withinPortal: false, transitionProps: { duration: 0 } },
        onDropdownOpen,
        onDropdownClose,
      })
      const button = countryButton()

      button.click()
      await flush()
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(onDropdownOpen).toHaveBeenCalledTimes(1)

      button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      button.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      button.click()
      await flush()
      expect(button.getAttribute('aria-expanded')).toBe('false')
      expect(onDropdownClose).toHaveBeenCalledTimes(1)
      expect(onDropdownOpen).toHaveBeenCalledTimes(1)
    },
  )
})
