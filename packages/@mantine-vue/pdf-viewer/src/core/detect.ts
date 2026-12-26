import type { PdfTextRange } from './search'

export type PdfSensitiveKind =
  | 'email'
  | 'phone'
  | 'creditCard'
  | 'iban'
  | 'ssn'
  | 'ipAddress'
  | 'url'

export interface PdfSensitiveRange extends PdfTextRange {
  kind: string
  text: string
}

/** Finds information in the text of a page, for example with a service. */
export type PdfDetector = (
  text: string,
) => Omit<PdfSensitiveRange, 'text'>[] | Promise<Omit<PdfSensitiveRange, 'text'>[]>

const getDigits = (text: string) => text.replace(/\D/g, '')

function isCreditCard(text: string) {
  const digits = getDigits(text)
  const sum = [...digits].reverse().reduce((total, digit, index) => {
    const value = Number(digit) * (index % 2 === 1 ? 2 : 1)

    return total + (value > 9 ? value - 9 : value)
  }, 0)

  return digits.length >= 13 && digits.length <= 19 && sum % 10 === 0 && !/^(\d)\1+$/.test(digits)
}

function isIban(text: string) {
  const plain = text.replace(/\s/g, '').toUpperCase()
  let remainder = 0

  for (const character of plain.slice(4) + plain.slice(0, 4)) {
    const value = parseInt(character, 36)

    remainder = (remainder * (value > 9 ? 100 : 10) + value) % 97
  }

  return plain.length >= 15 && plain.length <= 34 && remainder === 1
}

const PATTERNS: Record<PdfSensitiveKind, { pattern: RegExp; isValid?: (text: string) => boolean }> =
  {
    iban: {
      pattern:
        /(?<![A-Za-z0-9])[A-Z]{2}\d{2}(?:[ \u00a0]?[A-Z0-9]{4}){2,7}(?:[ \u00a0]?[A-Z0-9]{1,4})?(?![A-Za-z0-9])/g,
      isValid: isIban,
    },
    creditCard: { pattern: /(?<!\d)\d(?:[ \u00a0-]?\d){12,18}(?!\d)/g, isValid: isCreditCard },
    ssn: {
      pattern: /(?<![\d-])(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}(?![\d-])/g,
    },
    email: { pattern: /[\w.+-]+@[A-Za-z\d-]+(?:\.[A-Za-z\d-]+)+/g },
    ipAddress: {
      pattern:
        /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/g,
    },
    url: { pattern: /https?:\/\/[^\s<>"')\]]+/g },
    phone: {
      pattern: /(?<![\w.])(?:\+|00)?\(?\d[\d\u00a0 ()./-]{6,18}\d(?!\w)/g,
      isValid(text) {
        const { length } = getDigits(text)

        // A run of digits is an amount or a number of an invoice more often than a phone number.
        return (
          length >= 8 &&
          length <= 15 &&
          (/^(\+|00)/.test(text) ||
            (/[ ()/-]/.test(text) && /^\(?0|^\(?\d{3}\)?[ -]\d{3}[ -]\d{4}$/.test(text))) &&
          !/^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}$/.test(text)
        )
      },
    },
  }

export const SENSITIVE_KINDS = Object.keys(PATTERNS) as PdfSensitiveKind[]

/**
 * Finds sensitive information by its format. It is a help for reviewers and does not find
 * everything, so that the results have to be checked.
 */
export function detectSensitiveText(
  text: string,
  kinds: readonly PdfSensitiveKind[] = SENSITIVE_KINDS,
): PdfSensitiveRange[] {
  const found: PdfSensitiveRange[] = []

  // The order of the patterns decides which of two that overlap is kept.
  SENSITIVE_KINDS.filter((kind) => kinds.includes(kind)).forEach((kind) => {
    const { pattern, isValid } = PATTERNS[kind]

    for (const match of text.matchAll(pattern)) {
      let value = match[0]

      // The end of an IBAN is not marked, so that following words may be part of the match.
      while (kind === 'iban' && !isIban(value) && /[ \u00a0]/.test(value)) {
        value = value.replace(/[ \u00a0][^ \u00a0]*$/, '')
      }

      const start = match.index
      const end = start + value.length

      if (
        (!isValid || isValid(value)) &&
        !found.some((item) => item.start < end && item.end > start)
      ) {
        found.push({ kind, start, end, text: value })
      }
    }
  })

  return found.sort((a, b) => a.start - b.start)
}
