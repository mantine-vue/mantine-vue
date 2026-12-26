import type {
  PdfFieldCalculation,
  PdfFieldCondition,
  PdfFieldFormat,
  PdfFieldValidation,
  PdfFieldValue,
  PdfFormField,
} from '../types'

type Values = Readonly<Record<string, PdfFieldValue | undefined>>

/** Number of a value such as `1,234.50`, `1.234,50 €` or `(12)`. `NaN` for other texts. */
export function parseNumber(value: PdfFieldValue | undefined): number {
  if (typeof value === 'boolean') {
    return value ? 1 : 0
  }

  let text = (Array.isArray(value) ? value[0] : value)?.replace(/[^\d.,()+-]/g, '') ?? ''

  if (!/\d/.test(text)) {
    return Number.NaN
  }

  const isNegative = /^\(.*\)$/.test(text) || text.startsWith('-')

  text = text.replace(/[()+-]/g, '')

  const comma = text.lastIndexOf(',')
  const dot = text.lastIndexOf('.')

  if (comma > dot && (dot !== -1 || !/^\d{1,3}(,\d{3})+$/.test(text))) {
    text = text.replace(/\./g, '').replace(',', '.')
  } else {
    text = text.replace(/,/g, '')
  }

  const number = Number(text)

  return isNegative ? -number : number
}

/* Formulas */

const FUNCTIONS: Record<string, (...values: number[]) => number> = {
  sum: (...values) => values.reduce((sum, value) => sum + value, 0),
  min: Math.min,
  max: Math.max,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
  round: (value, digits = 0) => Math.round(value * 10 ** digits) / 10 ** digits,
}

/**
 * Calculates a formula such as `round({price} * {quantity} * 1.2, 2)`. Formulas come from
 * documents, so they are parsed rather than run as code.
 */
export function evaluateExpression(expression: string, getValue: (name: string) => number) {
  const tokens = expression.match(/\{[^}]*\}|\d+(?:\.\d+)?|[a-z]+|[-+*/(),]|\S/gi) ?? []
  let position = 0

  const fail = (): never => {
    throw new SyntaxError(`Invalid formula: ${expression}`)
  }
  const accept = (token: string) => {
    if (tokens[position] === token) {
      position += 1
      return true
    }

    return false
  }

  function factor(): number {
    const token = tokens[position]

    if (token === undefined) {
      return fail()
    }

    position += 1

    if (token === '-') {
      return -factor()
    }

    if (token === '(') {
      const value = sum()

      return accept(')') ? value : fail()
    }

    if (token.startsWith('{')) {
      return getValue(token.slice(1, -1).trim())
    }

    if (/^\d/.test(token)) {
      return Number(token)
    }

    const run = Object.hasOwn(FUNCTIONS, token.toLowerCase())
      ? FUNCTIONS[token.toLowerCase()]
      : undefined

    if (!run || !accept('(')) {
      return fail()
    }

    const values = [sum()]

    while (accept(',')) {
      values.push(sum())
    }

    return accept(')') ? run(...values) : fail()
  }

  function product(): number {
    let value = factor()

    for (;;) {
      if (accept('*')) {
        value *= factor()
      } else if (accept('/')) {
        value /= factor()
      } else {
        return value
      }
    }
  }

  function sum(): number {
    let value = product()

    for (;;) {
      if (accept('+')) {
        value += product()
      } else if (accept('-')) {
        value -= product()
      } else {
        return value
      }
    }
  }

  const result = sum()

  return position === tokens.length ? result : fail()
}

const getFormulaFields = ({ expression, fields = [] }: PdfFieldCalculation) =>
  expression ? [...expression.matchAll(/\{([^}]*)\}/g)].map((match) => match[1]!.trim()) : fields

function calculate(calculation: PdfFieldCalculation, values: Values): number {
  const numberOf = (name: string) => {
    const number = parseNumber(values[name])

    return Number.isNaN(number) ? 0 : number
  }

  if (calculation.operation === 'expression') {
    return evaluateExpression(calculation.expression ?? '', numberOf)
  }

  const numbers = getFormulaFields(calculation).map(numberOf)

  if (numbers.length === 0) {
    return 0
  }

  switch (calculation.operation) {
    case 'product':
      return numbers.reduce((product, value) => product * value, 1)
    case 'average':
      return FUNCTIONS.sum!(...numbers) / numbers.length
    case 'min':
      return Math.min(...numbers)
    case 'max':
      return Math.max(...numbers)
    default:
      return FUNCTIONS.sum!(...numbers)
  }
}

/** Text of a calculated number without the errors of binary fractions. */
const toText = (value: number) => (Number.isFinite(value) ? String(+value.toFixed(10)) : '')

/**
 * Values of all fields with a calculation. Fields that depend on each other are calculated in
 * order, and cycles end after one round.
 */
export function calculateFields(fields: PdfFormField[], values: Values): Record<string, string> {
  const calculated = new Map(
    fields.flatMap((field) =>
      field.calculation ? [[field.name, field.calculation] as const] : [],
    ),
  )
  const result: Record<string, string> = {}
  const visiting = new Set<string>()
  const current: Record<string, PdfFieldValue | undefined> = { ...values }

  function visit(name: string) {
    const calculation = calculated.get(name)

    if (!calculation || name in result || visiting.has(name)) {
      return
    }

    visiting.add(name)
    getFormulaFields(calculation).forEach(visit)

    try {
      result[name] = toText(calculate(calculation, current))
    } catch {
      result[name] = ''
    }

    current[name] = result[name]
  }

  calculated.forEach((_, name) => visit(name))

  return result
}

/* Conditions */

export function isConditionMet({ field, operator, value = '' }: PdfFieldCondition, values: Values) {
  const current = values[field]
  const texts = (Array.isArray(current) ? current : [current]).map((item) =>
    item === null || item === undefined || item === false ? '' : item === true ? 'true' : item,
  )

  switch (operator) {
    case 'equals':
      return texts.includes(value)
    case 'notEquals':
      return !texts.includes(value)
    case 'contains':
      return texts.some((text) => text.toLowerCase().includes(value.toLowerCase()))
    case 'greater':
      return parseNumber(current) > parseNumber(value)
    case 'less':
      return parseNumber(current) < parseNumber(value)
    case 'filled':
      return texts.some((text) => text !== '')
    case 'empty':
      return texts.every((text) => text === '')
    default:
      return true
  }
}

export const isFieldVisible = (field: PdfFormField, values: Values) =>
  !field.hidden && (!field.visibleWhen || isConditionMet(field.visibleWhen, values))

export const isFieldEmpty = (value: PdfFieldValue | undefined) =>
  value === null ||
  value === undefined ||
  value === false ||
  value === '' ||
  (Array.isArray(value) && value.length === 0)

/* Dates */

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

const isRealDate = (year: number, month: number, day: number) => {
  const date = new Date(Date.UTC(year, month - 1, day))

  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

/** ISO date of a text in a format such as `dd.mm.yyyy`, or `null`. */
export function parseDateText(text: string, pattern = 'yyyy-mm-dd'): string | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)

  if (iso) {
    return isRealDate(+iso[1]!, +iso[2]!, +iso[3]!) ? text : null
  }

  const parts = pattern.toLowerCase().match(/y+|m+|d+/g) ?? []
  const numbers = text.match(/\d+/g) ?? []

  if (numbers.length !== parts.length || parts.length !== 3) {
    return null
  }

  const read = (letter: string) => Number(numbers[parts.findIndex((part) => part[0] === letter)])
  const year = read('y') < 100 ? 2000 + read('y') : read('y')

  return isRealDate(year, read('m'), read('d'))
    ? `${pad(year, 4)}-${pad(read('m'))}-${pad(read('d'))}`
    : null
}

export function formatDateText(iso: string, pattern = 'yyyy-mm-dd') {
  const [year = 0, month = 0, day = 0] = iso.split('-').map(Number)

  return pattern
    .toLowerCase()
    .replace(/y+|m+|d+/g, (part) =>
      part[0] === 'y'
        ? pad(part.length > 2 ? year : year % 100, part.length > 2 ? 4 : 2)
        : pad(part[0] === 'm' ? month : day, part.length),
    )
}

/** Text of a value as it is shown while the field has no focus. */
export function formatFieldValue(
  value: PdfFieldValue | undefined,
  format?: PdfFieldFormat,
): string {
  const text = Array.isArray(value) ? value.join(', ') : typeof value === 'string' ? value : ''

  if (!format || text === '') {
    return text
  }

  if (format.kind === 'date') {
    const iso = parseDateText(text, format.pattern)

    return iso ? formatDateText(iso, format.pattern) : text
  }

  const number = parseNumber(text)

  if (Number.isNaN(number)) {
    return text
  }

  const decimals = format.decimals ?? 2
  const digits = (format.kind === 'percent' ? number * 100 : number).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })

  return format.kind === 'percent' ? `${digits}%` : `${format.currency ?? ''}${digits}`
}

/** What a field shows: the label of an option, or the formatted value. */
export function getFieldText(field: PdfFormField, value: PdfFieldValue | undefined): string {
  if (field.type === 'dropdown') {
    return field.options?.find((option) => option.value === value)?.label ?? formatFieldValue(value)
  }

  return formatFieldValue(value, field.format)
}

/* Validation */

export type PdfFieldProblem =
  | 'required'
  | 'number'
  | 'date'
  | 'min'
  | 'max'
  | 'minLength'
  | 'maxLength'
  | 'pattern'

/** What is wrong with the value of a field, or `null`. */
export function validateField(
  field: PdfFormField,
  value: PdfFieldValue | undefined,
): PdfFieldProblem | null {
  if (field.type === 'button' || field.type === 'signature') {
    return field.required && field.type === 'signature' && !field.signed && isFieldEmpty(value)
      ? 'required'
      : null
  }

  if (isFieldEmpty(value)) {
    return field.required && !field.readOnly ? 'required' : null
  }

  const { min, max, minLength, pattern }: PdfFieldValidation = field.validation ?? {}
  const text = Array.isArray(value) ? value.join(', ') : String(value)
  const isNumeric =
    field.type === 'number' || field.format?.kind === 'number' || field.format?.kind === 'percent'

  if (isNumeric && Number.isNaN(parseNumber(text))) {
    return 'number'
  }

  if (
    (field.type === 'date' || field.format?.kind === 'date') &&
    !parseDateText(text, field.format?.pattern)
  ) {
    return 'date'
  }

  if (min !== undefined && parseNumber(text) < min) {
    return 'min'
  }

  if (max !== undefined && parseNumber(text) > max) {
    return 'max'
  }

  if (minLength !== undefined && text.length < minLength) {
    return 'minLength'
  }

  if (field.maxLength && text.length > field.maxLength) {
    return 'maxLength'
  }

  if (pattern) {
    try {
      if (!new RegExp(`^(?:${pattern})$`, 'u').test(text)) {
        return 'pattern'
      }
    } catch {
      // A pattern that cannot be read does not lock the user out of the form.
    }
  }

  return null
}

/* Actions of the file */

const MARKER = 'mantine-vue:'

/** Settings of a field that PDF has no place for. */
interface StoredFieldSettings {
  type?: 'number' | 'date'
  calculation?: PdfFieldCalculation
  validation?: PdfFieldValidation
  visibleWhen?: PdfFieldCondition
  signer?: string
}

const quote = (value: string) =>
  JSON.stringify(value).replace(
    /[\u007f-\uffff]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )

function conditionScript({ field, operator, value = '' }: PdfFieldCondition) {
  const current = `String(this.getField(${quote(field)}).value)`
  const tests: Record<PdfFieldCondition['operator'], string> = {
    equals: `${current} == ${quote(value)}`,
    notEquals: `${current} != ${quote(value)}`,
    contains: `${current}.toLowerCase().indexOf(${quote(value.toLowerCase())}) != -1`,
    greater: `Number(${current}) > ${parseNumber(value) || 0}`,
    less: `Number(${current}) < ${parseNumber(value) || 0}`,
    filled: `${current} != "" && ${current} != "Off"`,
    empty: `${current} == "" || ${current} == "Off"`,
  }

  return `event.target.display = (${tests[operator]}) ? display.visible : display.hidden;`
}

function calculationScript(calculation: PdfFieldCalculation) {
  const names = getFormulaFields(calculation)
  const operations = { sum: 'SUM', product: 'PRD', average: 'AVG', min: 'MIN', max: 'MAX' } as const

  if (calculation.operation !== 'expression') {
    return `AFSimple_Calculate("${operations[calculation.operation]}", new Array(${names.map(quote).join(', ')}));`
  }

  // Only what the parser accepts ends up in the script.
  evaluateExpression(calculation.expression ?? '', () => 1)

  const formula = calculation
    .expression!.replace(/\b(min|max|abs|floor|ceil|round|sum)\b(?=\s*\()/gi, (name) =>
      ['sum', 'round'].includes(name.toLowerCase())
        ? `mv_${name.toLowerCase()}`
        : `Math.${name.toLowerCase()}`,
    )
    .replace(/\{([^}]*)\}/g, (_, name: string) => `mv_n(${quote(name.trim())})`)

  return [
    'var mv_doc = this;',
    'function mv_n(name) { return Number(mv_doc.getField(name).value) || 0; }',
    'function mv_sum() { var s = 0; for (var i = 0; i < arguments.length; i++) s += arguments[i]; return s; }',
    'function mv_round(v, d) { var f = Math.pow(10, d || 0); return Math.round(v * f) / f; }',
    `event.value = ${formula};`,
  ].join(' ')
}

/**
 * Scripts that make a field work in other viewers: format, validation and calculation. They
 * contain the settings as a comment, from which `parseFieldActions` restores them.
 */
export function createFieldActions(
  field: PdfFormField,
): Record<'F' | 'K' | 'V' | 'C', string | undefined> {
  const { format, validation, calculation, visibleWhen, signer, type } = field
  const stored: StoredFieldSettings = {
    ...(type === 'number' || type === 'date' ? { type } : undefined),
    ...(calculation ? { calculation } : undefined),
    ...(validation && Object.keys(validation).length > 0 ? { validation } : undefined),
    ...(visibleWhen ? { visibleWhen } : undefined),
    ...(signer ? { signer } : undefined),
  }
  const scripts = [
    calculation ? calculationScript(calculation) : '',
    visibleWhen ? conditionScript(visibleWhen) : '',
  ].filter(Boolean)
  const comment =
    Object.keys(stored).length > 0
      ? `/*${MARKER}${encodeURIComponent(JSON.stringify(stored)).replace(/\*/g, '%2A')}*/`
      : ''
  const actions: Record<'F' | 'K' | 'V' | 'C', string | undefined> = {
    F: undefined,
    K: undefined,
    V: undefined,
    C: [comment, ...scripts].filter(Boolean).join('\n') || undefined,
  }
  const kind = format?.kind ?? (type === 'date' ? 'date' : type === 'number' ? 'number' : undefined)

  if (kind === 'date') {
    const pattern = quote(format?.pattern ?? 'yyyy-mm-dd')

    actions.F = `AFDate_FormatEx(${pattern});`
    actions.K = `AFDate_KeystrokeEx(${pattern});`
  } else if (kind === 'number' && (format || type === 'number')) {
    const values = `${format?.decimals ?? 2}, 0, 0, 0, ${quote(format?.currency ?? '')}, true`

    actions.F = format ? `AFNumber_Format(${values});` : undefined
    actions.K = `AFNumber_Keystroke(${values});`
  } else if (kind === 'percent') {
    actions.F = `AFPercent_Format(${format?.decimals ?? 2}, 0);`
    actions.K = `AFPercent_Keystroke(${format?.decimals ?? 2}, 0);`
  }

  if (validation?.min !== undefined || validation?.max !== undefined) {
    actions.V = `AFRange_Validate(${validation.min !== undefined}, ${validation.min ?? 0}, ${validation.max !== undefined}, ${validation.max ?? 0});`
  }

  return actions
}

/** Whether a field takes part in the calculation order of the document. */
export const isCalculated = (field: PdfFormField) => !!field.calculation || !!field.visibleWhen

const splitArguments = (script: string) =>
  [...script.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(-?\d+(?:\.\d+)?|true|false)/g)].map(
    (match) => match[1] ?? match[2] ?? match[3] ?? '',
  )

const callOf = (script: string, name: string) => {
  const match = new RegExp(`${name}\\s*\\(([\\s\\S]*?)\\)\\s*(?:;|$)`).exec(script)

  return match ? splitArguments(match[1]!) : null
}

/**
 * Reads the settings of a field from its scripts. Only the well-known functions of Acrobat are
 * recognized. Scripts are never run.
 */
export function parseFieldActions(actions: Record<string, string[] | undefined>): Pick<
  PdfFormField,
  'format' | 'validation' | 'calculation' | 'visibleWhen' | 'signer'
> & {
  type?: 'number' | 'date'
} {
  const script = Object.values(actions).flat().filter(Boolean).join('\n')
  const marker = new RegExp(`/\\*${MARKER}([^*]*)\\*/`).exec(script)
  let stored: StoredFieldSettings = {}

  if (marker) {
    try {
      stored = JSON.parse(decodeURIComponent(marker[1]!))
    } catch {
      // The standard scripts below still apply.
    }
  }

  const result: ReturnType<typeof parseFieldActions> = {}
  const number = callOf(script, 'AFNumber_Format')
  const percent = callOf(script, 'AFPercent_Format')
  const date = callOf(script, 'AFDate_FormatEx')
  const range = callOf(script, 'AFRange_Validate')
  const simple = callOf(script, 'AFSimple_Calculate')

  if (number) {
    result.format = {
      kind: 'number',
      decimals: Number(number[0]) || 0,
      ...(number[4] ? { currency: number[4] } : undefined),
    }
    result.type = 'number'
  } else if (percent) {
    result.format = { kind: 'percent', decimals: Number(percent[0]) || 0 }
  } else if (
    date?.[0] &&
    /d/i.test(date[0]) &&
    /m/i.test(date[0]) &&
    /y/i.test(date[0]) &&
    !/m{3}|h/i.test(date[0])
  ) {
    result.format = { kind: 'date', pattern: date[0] }
    result.type = 'date'
  }

  if (range) {
    result.validation = {
      ...(range[0] === 'true' ? { min: Number(range[1]) } : undefined),
      ...(range[2] === 'true' ? { max: Number(range[3]) } : undefined),
    }
  }

  if (simple && simple.length > 1) {
    const operation = (
      { SUM: 'sum', PRD: 'product', AVG: 'average', MIN: 'min', MAX: 'max' } as const
    )[simple[0] as 'SUM']

    if (operation) {
      // Acrobat also writes all names into one text, separated by commas.
      const names = simple.slice(1).flatMap((name) => name.split(','))

      result.calculation = { operation, fields: names.map((name) => name.trim()) }
    }
  }

  return { ...result, ...stored }
}
