<script lang="ts">
import inputClasses from '../Input/Input.module.css'
import classes from './PhoneInput.module.css'

const mergedClasses = { ...inputClasses, ...classes }

const leftSectionWidth: Record<string, number> = {
  xs: 42,
  sm: 42,
  md: 50,
  lg: 54,
  xl: 58,
}

const defaultProps = {
  size: 'sm',
  searchable: true,
  international: true,
  valueFormat: 'international',
  nationalPrefixBehavior: 'auto',
  maxDropdownHeight: 250,
  searchPlaceholder: 'Search countries',
  selectCountryLabel: 'Select country',
} as const

export { mergedClasses, defaultProps }
</script>

<script setup lang="ts">
import { computed, h, nextTick, ref, useAttrs, watch } from 'vue'
import { assignRef, useUncontrolled } from '@mantine-vue/hooks'
import { omitAttrs, resolveNode, useProps, useReactiveSlots, useStyles } from '../../core'
import {
  Combobox,
  ComboboxChevron,
  ComboboxDropdown,
  ComboboxDropdownTarget,
  ComboboxEmpty,
  ComboboxEventsTarget,
  ComboboxOption,
  ComboboxOptions,
  ComboboxSearch,
  useCombobox,
} from '../Combobox'
import { InputBase } from '../InputBase'
import { ScrollAreaAutosize } from '../ScrollArea'
import { UnstyledButton } from '../UnstyledButton'
import { buildRawValue } from './build-raw-value/build-raw-value'
import { computeCursorPosition } from './compute-cursor-position/compute-cursor-position'
import {
  clampToMask,
  formatPhoneNumber,
  getMaskDigitCount,
} from './format-phone-number/format-phone-number'
import { filterCountries, getCountries } from './get-countries/get-countries'
import { getDigits } from './get-digits/get-digits'
import { guessCountry, matchesAreaCode } from './guess-country/guess-country'
import { parsePhoneValue } from './parse-phone-value/parse-phone-value'
import { ALL_COUNTRIES, type PhoneInputCountryData } from './phone-data'
import type {
  PhoneInputChangeDetails,
  PhoneInputEmits,
  PhoneInputOwnProps,
  PhoneInputSlots,
} from './PhoneInput.types'

defineOptions({ name: 'PhoneInput', inheritAttrs: false })

const rawProps = withDefaults(defineProps<PhoneInputOwnProps>(), {
  modelValue: undefined,
  defaultValue: undefined,
  searchable: undefined,
  international: undefined,
  withExtension: false,
  withCountryAutoDetect: false,
  nationalPrefixBehavior: undefined,
  dropdownOpened: undefined,
  withChevron: false,
  readOnly: false,
  disabled: false,
  unstyled: false,
})
const emit = defineEmits<PhoneInputEmits>()
defineSlots<PhoneInputSlots>()

const slots = useReactiveSlots<PhoneInputSlots>()
const attrs = useAttrs()
const props = useProps('PhoneInput', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'PhoneInput',
  props,
  classes: mergedClasses,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
})

const inputElement = ref<HTMLInputElement | null>(null)
let countryLocked = false
let nationalPrefixConsumed = false
let nationalPrefixAmbiguous = false
let userEnteredDialCode = false
/** Set by `paste` when the pasted text replaces the whole input, read by the next `input`. */
let pasteReplacesInput = false
let lastEmittedValue: string | undefined
let lastEmittedResolver = props.resolveCountry
let lastEmittedDetectedCountry: string | undefined

const countriesData = computed(() =>
  getCountries(ALL_COUNTRIES, {
    onlyCountries: props.onlyCountries,
    excludeCountries: props.excludeCountries,
    preferredCountries: props.preferredCountries,
  }),
)
const filteredCountries = computed(() => countriesData.value.countries)
const preferredList = computed(() => countriesData.value.preferredList)

const findCountryByIso2 = (iso2: string) =>
  filteredCountries.value.find((country) => country.iso2 === iso2.toLowerCase())

const detectCountry = (rawValue: string) => {
  const { phoneNumber } = parsePhoneValue(rawValue, props.withExtension)
  const detected = guessCountry(phoneNumber, filteredCountries.value)
  if (!detected || !props.resolveCountry) {
    return { country: detected, resolvedByCallback: false }
  }

  const candidates = filteredCountries.value.filter(
    (country) => country.dialCode === detected.dialCode,
  )
  if (candidates.length < 2) {
    return { country: detected, resolvedByCallback: false }
  }

  const iso2 = props.resolveCountry(phoneNumber, candidates)
  const resolved = candidates.find((country) => country.iso2 === iso2?.toLowerCase())
  return { country: resolved ?? detected, resolvedByCallback: !!resolved }
}

/** `national` values carry no dial code: the selected country supplies it. */
const national = computed(() => props.valueFormat === 'national')

const initialValue = props.modelValue ?? props.defaultValue
const initialDetection = initialValue && !national.value ? detectCountry(initialValue) : undefined
const inferredFromValue = initialDetection?.country
const defaultCountryData = props.defaultCountry
  ? findCountryByIso2(props.defaultCountry)
  : undefined
const initialCountry = inferredFromValue || defaultCountryData || null

const selectedCountry = ref<PhoneInputCountryData | null>(initialCountry)
let countryResolvedByCallback = initialDetection?.resolvedByCallback ?? false
const search = ref('')
const activeOptionId = ref<string | null>(null)

const [storedValue, setValue] = useUncontrolled<string>({
  value: () => props.modelValue,
  defaultValue: props.defaultValue,
  finalValue:
    !national.value && initialCountry && props.international ? `+${initialCountry.dialCode}` : '',
})

/**
 * In `national` format an empty value cannot hold the dial code shown in the input, so it is
 * kept here until the user types the national number.
 */
const dialCodeDraft = ref(
  national.value && initialValue === undefined && props.international && initialCountry
    ? `+${initialCountry.dialCode}`
    : '',
)

watch(
  [storedValue, national],
  ([stored, isNational]) => {
    if (dialCodeDraft.value && (stored || !isNational)) {
      dialCodeDraft.value = ''
    }
  },
  { flush: 'sync' },
)

/** The value with the dial code, which the component works with internally. */
const value = computed(() =>
  national.value
    ? storedValue.value && selectedCountry.value
      ? `+${selectedCountry.value.dialCode}${storedValue.value}`
      : storedValue.value || dialCodeDraft.value
    : storedValue.value,
)

const parsedValue = computed(() => parsePhoneValue(value.value, props.withExtension))

const formatValue = (rawValue: string, country: PhoneInputCountryData | null) => {
  const { phoneNumber, extension: phoneExtension } = parsePhoneValue(rawValue, props.withExtension)
  const formatted =
    phoneNumber === '+' ? '+' : country ? formatPhoneNumber(phoneNumber, country) : phoneNumber
  return phoneExtension === undefined ? formatted : `${formatted.trimEnd()} x${phoneExtension}`
}

const combobox = useCombobox({
  opened: () => props.dropdownOpened,
  onDropdownOpen: () => {
    if (props.searchable) combobox.focusSearchInput()
    else combobox.focusTarget()
    emit('dropdown-open')
  },
  onDropdownClose: () => {
    search.value = ''
    activeOptionId.value = null
    emit('dropdown-close')
  },
})

const isDetectedCountryDifferent = (
  detected: PhoneInputCountryData,
  current: PhoneInputCountryData | null,
  rawValue: string,
  resolvedByCallback = false,
) =>
  detected.iso2 !== current?.iso2 &&
  (detected.dialCode !== current?.dialCode ||
    matchesAreaCode(detected, parsePhoneValue(rawValue, props.withExtension).phoneNumber) ||
    resolvedByCallback ||
    countryResolvedByCallback)

function setCountry(country: PhoneInputCountryData) {
  selectedCountry.value = country
  emit('country-change', country)
}

watch(
  [
    () => props.modelValue,
    filteredCountries,
    () => props.resolveCountry,
    () => props.withExtension,
    national,
  ],
  () => {
    const current = props.modelValue
    if (current !== undefined && current !== lastEmittedValue) {
      userEnteredDialCode = false
      nationalPrefixConsumed = false
      nationalPrefixAmbiguous = false
    }

    const isOwnEcho =
      !national.value &&
      current !== undefined &&
      current === lastEmittedValue &&
      (countryLocked ||
        props.resolveCountry === lastEmittedResolver ||
        detectCountry(current).country?.iso2 === lastEmittedDetectedCountry)
    const { country: detected, resolvedByCallback } =
      current && !national.value && !isOwnEcho
        ? detectCountry(current)
        : { country: undefined, resolvedByCallback: false }

    if (detected) {
      if (
        isDetectedCountryDifferent(
          detected,
          selectedCountry.value,
          current ?? '',
          resolvedByCallback,
        )
      ) {
        countryResolvedByCallback = resolvedByCallback
        setCountry(detected)
      } else if (detected.iso2 === selectedCountry.value?.iso2) {
        countryResolvedByCallback = resolvedByCallback
      }
      return
    }

    if (
      selectedCountry.value &&
      !filteredCountries.value.find((country) => country.iso2 === selectedCountry.value!.iso2)
    ) {
      const fallback = filteredCountries.value[0] || null
      countryResolvedByCallback = false
      selectedCountry.value = fallback
      if (fallback) emit('country-change', fallback)
    }
  },
  { immediate: true },
)

watch(search, () => {
  if (combobox.dropdownOpened) nextTick(combobox.selectFirstOption)
})

const toDisplayValue = (formatted: string, country: PhoneInputCountryData | null) =>
  props.international || !country ? formatted : formatted.replace(`+${country.dialCode} `, '')

const formattedValue = computed(() => formatValue(value.value, selectedCountry.value))
const displayValue = computed(() => toDisplayValue(formattedValue.value, selectedCountry.value))

function setInputRef(node: any) {
  inputElement.value = node?.$el ?? node ?? null
  assignRef((attrs as any).rootRef, inputElement.value)
}

/** Keeps the DOM value in sync when the formatted value did not change after the input. */
function syncInput(selection?: number) {
  nextTick(() => {
    const input = inputElement.value
    if (!input) return
    if (input.value !== displayValue.value) input.value = displayValue.value
    // Only called from input events, so the input is the one being edited
    if (selection !== undefined) {
      requestAnimationFrame(() => input.setSelectionRange(selection, selection))
    }
  })
}

function focusInputAfterDialCode(country: PhoneInputCountryData, rawValue: string) {
  requestAnimationFrame(() => {
    const input = inputElement.value
    if (!input) return
    input.focus()
    if (!props.international) {
      input.setSelectionRange(0, 0)
      return
    }
    const formatted = formatPhoneNumber(rawValue, country)
    const dialCodePrefix = `+${country.dialCode} `
    const cursorPos = formatted.startsWith(dialCodePrefix)
      ? dialCodePrefix.length
      : formatted.length
    input.setSelectionRange(cursorPos, cursorPos)
  })
}

function emitChange(rawValue: string, details: PhoneInputChangeDetails) {
  let nextValue = rawValue
  if (national.value) {
    const prefix = details.country && `+${details.country.dialCode}`
    nextValue =
      prefix && rawValue.startsWith(prefix)
        ? rawValue.slice(prefix.length)
        : rawValue.startsWith('+')
          ? ''
          : rawValue
    dialCodeDraft.value = nextValue ? '' : rawValue
  }

  lastEmittedValue = nextValue
  lastEmittedResolver = props.resolveCountry
  lastEmittedDetectedCountry = national.value ? undefined : detectCountry(rawValue).country?.iso2
  setValue(nextValue)
  emit('update:modelValue', nextValue)
  emit(
    'change',
    nextValue,
    props.withExtension
      ? { ...details, extension: parsePhoneValue(rawValue, true).extension ?? '' }
      : details,
  )
}

function handleValueChange(rawValue: string, country: PhoneInputCountryData | null) {
  emitChange(rawValue, { formattedValue: formatValue(rawValue, country), country })
}

function handleInput(event: Event) {
  ;(attrs as any).onInput?.(event)
  const input = event.currentTarget as HTMLInputElement
  const inputEvent = event as InputEvent
  const pastedWholeNumber =
    inputEvent.inputType === 'insertFromPaste' &&
    (pasteReplacesInput || inputEvent.data === input.value)
  pasteReplacesInput = false
  const restartIndex = Math.max(input.value.lastIndexOf('+'), 0)
  const inputValue = input.value.slice(restartIndex)
  const { phoneNumber: inputNumber, extension: inputExtension } = parsePhoneValue(
    inputValue,
    props.withExtension,
  )
  const cursorPos = Math.max((input.selectionStart ?? input.value.length) - restartIndex, 0)
  const digitsOnly = getDigits(inputNumber).replace(/^\+/, '')
  const hasPlus = inputNumber.includes('+')
  const current = selectedCountry.value
  const phoneValue = parsedValue.value.phoneNumber
  const autoDetectEnabled = props.withCountryAutoDetect || !current
  const canAutoDetect = autoDetectEnabled && !countryLocked

  if (!digitsOnly) {
    nationalPrefixConsumed = false
    nationalPrefixAmbiguous = false
    userEnteredDialCode = hasPlus
    if (props.withCountryAutoDetect || !current) {
      countryLocked = false
    }

    if (hasPlus) {
      emitChange('+', { formattedValue: '+', country: current })
      syncInput(1)
    } else {
      handleValueChange('', current)
      syncInput()
    }
    return
  }

  const typedRaw = getDigits(inputNumber)
  const hasInternationalPrefix = typedRaw.startsWith('+')
  const nationalWithoutCountry = national.value && !current && !hasInternationalPrefix
  const typedCountry =
    current && hasInternationalPrefix && (countryLocked || !autoDetectEnabled)
      ? detectCountry(typedRaw).country
      : undefined
  const dialCodeChanged = !!typedCountry && typedCountry.dialCode !== current?.dialCode
  const dialCodeIncomplete = hasInternationalPrefix && !canAutoDetect && !typedCountry
  const detectNow = canAutoDetect || dialCodeChanged || dialCodeIncomplete

  if (dialCodeChanged) {
    countryLocked = false
  }

  const international = !!props.international
  const nationalPrefixBehavior = props.nationalPrefixBehavior
  const preferSelectedCountry = !!current && !hasInternationalPrefix

  const nationalDigits =
    international && typedRaw.startsWith(`+${current?.dialCode}`)
      ? typedRaw.slice((current?.dialCode.length ?? 0) + 1)
      : typedRaw.replace(/^\+/, '')
  const hasNationalPrefix =
    !!current?.nationalPrefix && nationalDigits.startsWith(current.nationalPrefix)
  const previousDisplay = current
    ? toDisplayValue(formatPhoneNumber(phoneValue, current), current)
    : phoneValue
  const addedLength = inputNumber.length - previousDisplay.length
  const isInsertion =
    addedLength > 0 &&
    Array.from({ length: previousDisplay.length + 1 }, (_, index) => index).some(
      (index) =>
        inputNumber.slice(0, index) + inputNumber.slice(index + addedLength) === previousDisplay,
    )
  const replacesValue =
    !inputNumber.startsWith(previousDisplay) &&
    !previousDisplay.startsWith(inputNumber) &&
    !isInsertion
  if (!previousDisplay || replacesValue || restartIndex > 0 || phoneValue === '+') {
    userEnteredDialCode = hasInternationalPrefix
  }

  if (!hasNationalPrefix || replacesValue || restartIndex > 0 || userEnteredDialCode) {
    nationalPrefixAmbiguous = false
  }
  if (hasNationalPrefix && phoneValue === `+${current!.dialCode}` && !userEnteredDialCode) {
    nationalPrefixAmbiguous = true
  }

  const forceNationalPrefix =
    (nationalPrefixBehavior === 'strip' ||
      (nationalPrefixBehavior === 'auto' && international && !hasInternationalPrefix)) &&
    hasNationalPrefix &&
    !userEnteredDialCode &&
    !nationalPrefixConsumed &&
    (!phoneValue ||
      phoneValue === `+${current!.dialCode}` ||
      (replacesValue &&
        (nationalDigits.length === current!.nationalPrefix?.length ||
          inputNumber[0] !== previousDisplay[0]))) &&
    (!hasInternationalPrefix || nationalDigits === current!.nationalPrefix)
  const normalizeNationalPrefix =
    nationalPrefixBehavior !== 'preserve' &&
    (!hasNationalPrefix ||
      current!.nationalPrefix === '0' ||
      forceNationalPrefix ||
      (nationalDigits.length > getMaskDigitCount(current!.format) &&
        (!phoneValue ||
          phoneValue === `+${current!.dialCode}` ||
          replacesValue ||
          nationalPrefixAmbiguous)))

  const fullRaw = buildRawValue(inputNumber, {
    canAutoDetect: detectNow,
    international,
    selectedCountry: current,
    normalizeNationalPrefix,
    forceNationalPrefix,
    preferSelectedCountry,
    pastedWholeNumber,
  })
  if (hasNationalPrefix && fullRaw !== `+${current!.dialCode}${nationalDigits}`) {
    nationalPrefixAmbiguous = false
  }
  let country = current

  if (detectNow && !nationalWithoutCountry) {
    const { country: detected, resolvedByCallback } = detectCountry(fullRaw)
    if (detected && isDetectedCountryDifferent(detected, current, fullRaw, resolvedByCallback)) {
      country = detected
      countryResolvedByCallback = resolvedByCallback
      setCountry(detected)
    } else if (detected?.iso2 === country?.iso2) {
      countryResolvedByCallback = resolvedByCallback
    }
  }

  const newRaw = nationalWithoutCountry ? digitsOnly : clampToMask(fullRaw, country)
  if (international && !hasInternationalPrefix && fullRaw === `+${typedRaw}`) {
    userEnteredDialCode = true
  }

  nationalPrefixConsumed = forceNationalPrefix && newRaw === `+${country?.dialCode}`
  const newValue = inputExtension === undefined ? newRaw : `${newRaw}x${inputExtension}`
  const newFormatted = formatValue(newValue, country)
  const formattedNumber = country ? formatPhoneNumber(newRaw, country) : newRaw
  const newDisplayRaw =
    international || !country ? newRaw : newRaw.slice(country.dialCode.length + 1)
  const extensionIndex = inputExtension === undefined ? -1 : inputValue.search(/x/i)
  const newCursor =
    inputExtension !== undefined && cursorPos > extensionIndex
      ? toDisplayValue(newFormatted, country).length -
        inputExtension.length +
        inputValue.slice(extensionIndex + 1, cursorPos).replace(/\D/g, '').length
      : computeCursorPosition(
          inputNumber,
          Math.min(cursorPos, inputNumber.length),
          newDisplayRaw,
          toDisplayValue(formattedNumber, country),
          !!inputEvent.inputType?.startsWith('delete'),
        )

  emitChange(newValue, { formattedValue: newFormatted, country })
  syncInput(newCursor)
}

function handleKeydown(event: KeyboardEvent) {
  ;(attrs as any).onKeydown?.(event)

  if (props.readOnly || event.defaultPrevented || event.isComposing) {
    return
  }

  const input = event.currentTarget as HTMLInputElement
  const cursor = input.selectionStart
  if (
    cursor !== null &&
    cursor === input.selectionEnd &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.shiftKey
  ) {
    if (event.key === 'Backspace' && cursor > 0) {
      let start = cursor - 1
      while (start > 0 && !/[\d+x]/i.test(input.value[start])) {
        start--
      }
      input.setSelectionRange(start, cursor)
    } else if (event.key === 'Delete' && cursor < input.value.length) {
      let start = cursor
      while (start < input.value.length && !/[\dx]/i.test(input.value[start])) {
        start++
      }
      if (start < input.value.length) {
        input.setSelectionRange(start, start + 1)
      } else if (input.value !== '+') {
        event.preventDefault()
      }
    }
  }

  if (!combobox.dropdownOpened) {
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeOptionId.value = combobox.selectNextOption()
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeOptionId.value = combobox.selectPreviousOption()
  } else if (event.key === 'Enter' && combobox.getSelectedOptionIndex() !== -1) {
    event.preventDefault()
    combobox.clickSelectedOption()
  } else if (event.key === 'Escape') {
    combobox.closeDropdown('keyboard')
  }
}

function handlePaste(event: ClipboardEvent) {
  ;(attrs as any).onPaste?.(event)
  const {
    selectionStart,
    selectionEnd,
    value: inputValue,
  } = event.currentTarget as HTMLInputElement
  pasteReplacesInput =
    !event.defaultPrevented && selectionStart === 0 && selectionEnd === inputValue.length
}

function handleCountrySelect(iso2: string) {
  const country = findCountryByIso2(String(iso2))
  if (!country) {
    return
  }

  const previousCountry = selectedCountry.value
  // Read before the country changes: in `national` format the value depends on the country.
  const { phoneNumber: phoneValue, extension } = parsedValue.value
  countryLocked = true
  countryResolvedByCallback = false
  nationalPrefixConsumed = false
  nationalPrefixAmbiguous = false
  userEnteredDialCode = false
  setCountry(country)

  const currentDigits = phoneValue.replace(/\D/g, '')
  const oldDialCode = previousCountry?.dialCode
  // A national number typed before any country was selected keeps its digits.
  const newRaw =
    oldDialCode && currentDigits.startsWith(oldDialCode)
      ? `+${country.dialCode}${currentDigits.slice(oldDialCode.length)}`
      : national.value && !oldDialCode && !phoneValue.startsWith('+')
        ? `+${country.dialCode}${currentDigits}`
        : `+${country.dialCode}`

  const clamped = clampToMask(newRaw, country)
  handleValueChange(extension === undefined ? clamped : `${clamped}x${extension}`, country)
  combobox.closeDropdown()
  focusInputAfterDialCode(country, clamped)
}

const preferredIso2Set = computed(() => new Set(preferredList.value.map((country) => country.iso2)))
const mainCountries = computed(() =>
  preferredIso2Set.value.size > 0
    ? filteredCountries.value.filter((country) => !preferredIso2Set.value.has(country.iso2))
    : filteredCountries.value,
)
const searchedCountries = computed(() =>
  search.value
    ? filterCountries(mainCountries.value, search.value, props.getCountryLabel)
    : mainCountries.value,
)
const searchedPreferred = computed(() =>
  search.value
    ? filterCountries(preferredList.value, search.value, props.getCountryLabel)
    : preferredList.value,
)

const countryButtonLabel = computed(() =>
  selectedCountry.value
    ? (props.getCountryLabel?.(selectedCountry.value) ?? selectedCountry.value.name)
    : props.selectCountryLabel,
)

const renderNothingFoundMessage = () => resolveNode(props.nothingFoundMessage)

const hasFlagRenderer = computed(() => !!slots.flag || !!props.renderFlag)
const renderFlag = (country: PhoneInputCountryData | null) =>
  slots.flag ? slots.flag({ country }) : props.renderFlag?.(country)

const countryButton = computed(() =>
  h(
    UnstyledButton as any,
    {
      type: 'button',
      disabled: props.disabled || props.readOnly,
      'aria-label': countryButtonLabel.value,
      'aria-haspopup': 'listbox',
      'aria-expanded': combobox.dropdownOpened,
      'aria-controls': combobox.dropdownOpened && combobox.listId ? combobox.listId : undefined,
      ...getStyles('countryButton', { focusable: true }),
      onClick: () => combobox.toggleDropdown(),
    },
    () => [
      hasFlagRenderer.value
        ? h('span', getStyles('countryButtonFlag'), [renderFlag(selectedCountry.value) as any])
        : selectedCountry.value
          ? h('span', getStyles('countryButtonCode'), selectedCountry.value.iso2.toUpperCase())
          : null,
      props.withChevron ? h(ComboboxChevron, { size: props.size }) : null,
    ],
  ),
)

const renderOptionContent = (country: PhoneInputCountryData) => {
  if (slots.countryOption) return slots.countryOption({ country })
  if (props.renderCountryOption) return props.renderCountryOption(country)
  return h('span', getStyles('countryOption'), [
    hasFlagRenderer.value ? (renderFlag(country) as any) : null,
    h('span', getStyles('optionName'), country.name),
    h('span', getStyles('optionDialCode'), `+${country.dialCode}`),
  ])
}

const OptionContent = (optionProps: { country: PhoneInputCountryData }) =>
  renderOptionContent(optionProps.country)

const inputAttrs = computed(() => omitAttrs(attrs, ['onInput', 'onKeydown', 'onPaste', 'rootRef']))

const showNothingFound = computed(
  () =>
    searchedCountries.value.length === 0 &&
    searchedPreferred.value.length === 0 &&
    (!!props.nothingFoundMessage || !!slots.nothingFound),
)

defineExpose({ inputElement })
</script>

<template>
  <Combobox
    v-bind="props.comboboxProps"
    :store="combobox"
    __static-selector="PhoneInput"
    :class-names="props.classNames"
    :styles="props.styles"
    :unstyled="props.unstyled"
    :size="props.size"
    :read-only="props.readOnly"
    @option-submit="handleCountrySelect"
  >
    <ComboboxDropdownTarget>
      <ComboboxEventsTarget
        target-type="input"
        :with-keyboard-navigation="false"
        :with-aria-attributes="false"
      >
        <InputBase
          v-bind="inputAttrs"
          :root-ref="setInputRef"
          type="tel"
          :inputmode="
            (attrs as any).inputmode ??
            (attrs as any).inputMode ??
            (props.withExtension ? 'text' : undefined)
          "
          component="input"
          __static-selector="PhoneInput"
          :__styles-api-props="props"
          :class-names="props.classNames"
          :styles="props.styles"
          :unstyled="props.unstyled"
          :autocomplete="props.autoComplete ?? 'off'"
          :aria-controls="combobox.dropdownOpened && combobox.listId ? combobox.listId : undefined"
          :aria-activedescendant="combobox.dropdownOpened ? activeOptionId || undefined : undefined"
          :data-expanded="combobox.dropdownOpened || undefined"
          :data-mantine-stop-propagation="combobox.dropdownOpened || undefined"
          :left-section="
            (attrs as any).leftSection ?? (attrs as any)['left-section'] ?? countryButton
          "
          left-section-pointer-events="all"
          :left-section-width="leftSectionWidth[props.size as string]"
          :size="props.size"
          :disabled="props.disabled"
          :read-only="props.readOnly"
          :model-value="displayValue"
          @input="handleInput"
          @keydown="handleKeydown"
          @paste="handlePaste"
        >
          <template v-if="slots.label" #label><slot name="label" /></template>
          <template v-if="slots.description" #description><slot name="description" /></template>
          <template v-if="slots.error" #error><slot name="error" /></template>
          <template v-if="slots.rightSection" #rightSection><slot name="rightSection" /></template>
        </InputBase>
      </ComboboxEventsTarget>
    </ComboboxDropdownTarget>

    <ComboboxDropdown :hidden="props.readOnly || props.disabled">
      <ComboboxSearch
        v-if="props.searchable"
        v-model="search"
        :placeholder="props.searchPlaceholder"
        autocomplete="search-countries"
        @update:model-value="combobox.resetSelectedOption()"
      />

      <ComboboxOptions>
        <ScrollAreaAutosize :mah="props.maxDropdownHeight" type="scroll">
          <template v-if="searchedPreferred.length > 0">
            <ComboboxOption
              v-for="country in searchedPreferred"
              :key="`preferred-${country.iso2}`"
              :value="country.iso2"
            >
              <OptionContent :country="country" />
            </ComboboxOption>
            <div v-bind="getStyles('divider')" />
          </template>

          <ComboboxOption
            v-for="country in searchedCountries"
            :key="country.iso2"
            :value="country.iso2"
          >
            <OptionContent :country="country" />
          </ComboboxOption>

          <ComboboxEmpty v-if="showNothingFound">
            <slot name="nothingFound"><component :is="renderNothingFoundMessage" /></slot>
          </ComboboxEmpty>
        </ScrollAreaAutosize>
      </ComboboxOptions>
    </ComboboxDropdown>
  </Combobox>
</template>
