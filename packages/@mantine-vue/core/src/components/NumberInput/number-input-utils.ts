import type { NumberFormatterOptions } from '../NumberFormatter'
import type { NumberInputValue } from './NumberInput.types'

/**
 * Pure value handling for `NumberInput`.
 *
 * Kept apart from the component: the parsing, clamping and caret rules are the bulk of
 * the logic, are entirely independent of Vue, and are far easier to reason about — and
 * to test — on their own.
 */

const leadingDecimalZeroPattern = /^(0\.0*|-0(\.0*)?)$/
const leadingZerosPattern = /^-?0\d+(\.\d+)?\.?$/
const trailingZerosPattern = /\.\d*0$/
const trailingDecimalSeparatorPattern = /^-?\d+\.$/

export function clamp(value: number, min?: number, max?: number) {
  return Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min ?? Number.NEGATIVE_INFINITY, value))
}

export function clampBigInt(value: bigint, min?: bigint, max?: bigint) {
  if (min !== undefined && value < min) {
    return min
  }

  if (max !== undefined && value > max) {
    return max
  }

  return value
}

export function canStep(value: number | string) {
  if (typeof value === 'number') {
    return value < Number.MAX_SAFE_INTEGER
  }

  return (
    value === '' ||
    (value !== '-' && !Number.isNaN(Number(value)) && Number(value) < Number.MAX_SAFE_INTEGER)
  )
}

export function canStepBigInt(value: bigint | string, allowNegative: boolean) {
  if (typeof value === 'bigint') {
    return true
  }

  return (
    value === '' ||
    (value !== '-' && (allowNegative || !value.startsWith('-')) && /^-?\d+$/.test(value))
  )
}

export function stripFormatting(value: string, options: NumberFormatterOptions) {
  let next = value

  if (options.prefix && next.startsWith(options.prefix)) {
    next = next.slice(options.prefix.length)
  }

  if (options.suffix) {
    next = next.split(options.suffix).join('')
  }

  const separator = options.thousandSeparator === true ? ',' : options.thousandSeparator

  if (separator) {
    next = next.split(String(separator)).join('')
  }

  if (options.decimalSeparator && options.decimalSeparator !== '.') {
    next = next.replace(options.decimalSeparator, '.')
  }

  return next.trim()
}

export function parseNumberInputValue(
  rawValue: string,
  allowDecimal: boolean,
  allowNegative: boolean,
  allowLeadingZeros: boolean,
  decimalScale?: number,
  fixedDecimalScale?: boolean,
): NumberInputValue {
  let normalized = rawValue

  if (!allowNegative) {
    normalized = normalized.replace(/-/g, '')
  }

  if (!allowDecimal) {
    normalized = normalized.split('.')[0]
  }

  if (allowDecimal && typeof decimalScale === 'number' && normalized.includes('.')) {
    const [integerPart, decimalPart = ''] = normalized.split('.')
    normalized = `${integerPart}.${decimalPart.slice(0, decimalScale)}`
  }

  if (normalized === '' || (allowNegative && normalized === '-') || normalized.endsWith('.')) {
    return normalized
  }

  if (fixedDecimalScale && typeof decimalScale === 'number' && normalized.includes('.')) {
    const [, decimalPart = ''] = normalized.split('.')

    if (decimalPart.length < decimalScale) {
      return normalized
    }
  }

  if (trailingZerosPattern.test(normalized) || leadingDecimalZeroPattern.test(normalized)) {
    return normalized
  }

  if (allowLeadingZeros && leadingZerosPattern.test(normalized)) {
    return normalized
  }

  const parsed = Number(normalized)

  // A value of 14 characters or more (the decimal separator aside) stays a
  // string: a float cannot represent every such value exactly.
  if (
    Number.isNaN(parsed) ||
    Math.abs(parsed) >= Number.MAX_SAFE_INTEGER ||
    normalized.replace('.', '').length >= 14
  ) {
    return normalized
  }

  return parsed
}

export function sanitizeNumberInputString(
  rawValue: string,
  allowDecimal: boolean,
  allowNegative: boolean,
  decimalScale?: number,
) {
  let normalized = ''
  let hasDecimalSeparator = false
  let minusSigns = 0

  for (const character of rawValue) {
    if (character === '.' && !allowDecimal) {
      break
    }

    if (/\d/.test(character)) {
      normalized += character
    } else if (character === '-' && allowNegative) {
      minusSigns += 1
    } else if (character === '.' && allowDecimal && !hasDecimalSeparator) {
      normalized += character
      hasDecimalSeparator = true
    }
  }

  // A minus sign typed anywhere negates the value, and a
  // second one cancels it.
  if (minusSigns % 2 === 1) {
    normalized = `-${normalized}`
  }

  if (normalized.startsWith('.')) {
    normalized = `0${normalized}`
  } else if (normalized.startsWith('-.')) {
    normalized = `-0${normalized.slice(1)}`
  }

  if (typeof decimalScale === 'number' && normalized.includes('.')) {
    const [integerPart, decimalPart = ''] = normalized.split('.')
    return `${integerPart}.${decimalPart.slice(0, decimalScale)}`
  }

  return normalized
}

function withTrailingSeparator(value: number, hasTrailingDecimalSeparator: boolean) {
  return hasTrailingDecimalSeparator ? `${value}.` : value
}

export function sanitizeInputOnBlur(
  value: string,
  options: { min?: number; max?: number; trim: boolean; clamp: boolean },
) {
  const hasTrailingDecimalSeparator = trailingDecimalSeparatorPattern.test(value)
  const trimmed = options.trim ? value.replace(/^0+(?=\d)/, '') : value
  const parsedValue = parseFloat(trimmed)

  if (Number.isNaN(parsedValue)) {
    return trimmed
  }

  if (!options.clamp) {
    return options.trim ? withTrailingSeparator(parsedValue, hasTrailingDecimalSeparator) : value
  }

  const clamped =
    parsedValue > Number.MAX_SAFE_INTEGER && options.max !== undefined
      ? options.max
      : clamp(parsedValue, options.min, options.max)

  if (!options.trim && clamped === parsedValue) {
    return value
  }

  return withTrailingSeparator(clamped, hasTrailingDecimalSeparator)
}

export interface NormalizePastedValueOptions {
  decimalSeparator: string
  thousandSeparator?: string
  allowedDecimalSeparators: string[]
  thousandsGroupStyle?: 'thousand' | 'lakh' | 'wan' | 'none'
}

function countTrailingDigits(value: string, from: number) {
  let count = 0
  while (from + count < value.length && /\d/.test(value[from + count])) count += 1
  return count
}

export function normalizePastedValue(value: string, options: NormalizePastedValueOptions) {
  const candidates = new Set(
    [...options.allowedDecimalSeparators, options.decimalSeparator].filter(
      (separator) => separator.length === 1,
    ),
  )
  const chars = value.split('')
  const occurrences = chars.reduce<number[]>((result, char, index) => {
    if (candidates.has(char)) result.push(index)
    return result
  }, [])

  if (occurrences.length === 0) return value

  const lastIndex = occurrences[occurrences.length - 1]
  const lastChar = chars[lastIndex]
  const lastCharCount = occurrences.filter((index) => chars[index] === lastChar).length
  const lastGroupSize = options.thousandsGroupStyle === 'wan' ? 4 : 3
  let decimalIndex = -1

  if (lastCharCount === 1) {
    if (lastChar === options.decimalSeparator) decimalIndex = lastIndex
    else if (lastChar === options.thousandSeparator) {
      decimalIndex = countTrailingDigits(value, lastIndex + 1) === lastGroupSize ? -1 : lastIndex
    } else decimalIndex = lastIndex
  }

  return chars
    .map((char, index) => {
      if (index === decimalIndex) return options.decimalSeparator
      if (candidates.has(char) && char !== options.thousandSeparator) return ''
      return char
    })
    .join('')
}

function isSignificant(char: string, decimalSeparator: string) {
  return /\d/.test(char) || char === decimalSeparator
}

export function getCaretPositionAfterPaste(
  rawValue: string,
  rawCaret: number,
  formattedValue: string,
  decimalSeparator: string,
) {
  let remaining = 0
  for (let index = 0; index < rawCaret && index < rawValue.length; index += 1) {
    if (isSignificant(rawValue[index], decimalSeparator)) remaining += 1
  }

  if (remaining === 0) return Math.min(rawCaret, formattedValue.length)

  for (let index = 0; index < formattedValue.length; index += 1) {
    if (isSignificant(formattedValue[index], decimalSeparator)) {
      remaining -= 1
      if (remaining === 0) return index + 1
    }
  }

  return formattedValue.length
}

export function isInRange(
  value: number | undefined,
  min: number | undefined,
  max: number | undefined,
) {
  if (value === undefined) {
    return true
  }

  const minValid = min === undefined || value >= min
  const maxValid = max === undefined || value <= max

  return minValid && maxValid
}

export function isStrictAllowed(
  value: NumberInputValue,
  min?: number | bigint,
  max?: number | bigint,
) {
  if (value === '' || value === '-') {
    return true
  }

  if (typeof value === 'bigint') {
    return (
      (min === undefined || value >= BigInt(min)) && (max === undefined || value <= BigInt(max))
    )
  }

  if (typeof min === 'bigint' || typeof max === 'bigint') {
    return true
  }

  const parsed = typeof value === 'number' ? value : Number(value)

  if (Number.isNaN(parsed)) {
    return true
  }

  return isInRange(parsed, min, max)
}

export function restoreInputValue(input: HTMLInputElement, value: string) {
  input.value = value
}

export function getCaretBoundaries(value: string, options: NumberFormatterOptions) {
  const min = options.prefix && value.startsWith(options.prefix) ? options.prefix.length : 0
  const max =
    options.suffix && value.endsWith(options.suffix)
      ? value.length - options.suffix.length
      : value.length

  return { min, max }
}

export function clampCaretPosition(position: number, min: number, max: number) {
  return Math.min(max, Math.max(min, position))
}

export function parseBigIntInputValue(
  rawValue: string,
  allowNegative: boolean,
  allowLeadingZeros: boolean,
) {
  const normalized = allowNegative ? rawValue : rawValue.replace(/-/g, '')

  if (normalized === '' || (allowNegative && normalized === '-')) {
    return normalized
  }

  if (!/^-?\d+$/.test(normalized) || (allowLeadingZeros && leadingZerosPattern.test(normalized))) {
    return rawValue
  }

  try {
    return BigInt(normalized)
  } catch {
    return normalized
  }
}

export function toNumeric(value: NumberInputValue | undefined) {
  if (typeof value === 'number') {
    return value
  }

  if (typeof value === 'bigint') {
    return value
  }

  if (typeof value === 'string' && value !== '' && value !== '-') {
    const parsed = Number(value)
    return Number.isNaN(parsed) ? undefined : parsed
  }

  return undefined
}

export function getDecimalPlaces(value: number | string) {
  const match = String(value).match(/(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/)
  return Math.max(0, (match?.[1]?.length || 0) - (match?.[2] ? Number(match[2]) : 0))
}
