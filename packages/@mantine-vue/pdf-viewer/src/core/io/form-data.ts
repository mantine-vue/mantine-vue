import { PdfError, type PdfFieldValue } from '../../types'

export type PdfFormDataFormat = 'json' | 'xfdf' | 'fdf' | 'csv'

type Values = Record<string, PdfFieldValue>

const toText = (value: PdfFieldValue): string =>
  Array.isArray(value)
    ? value.join('; ')
    : value === true
      ? 'Yes'
      : value === false
        ? 'Off'
        : (value ?? '')

/* FDF, the predecessor of XFDF, uses the syntax of PDF files. */

const fdfString = (value: string) =>
  /^[\u0020-\u007e]*$/.test(value)
    ? `(${value.replace(/[\\()]/g, '\\$&')})`
    : `<FEFF${[...Array(value.length).keys()]
        .map((index) => value.charCodeAt(index).toString(16).padStart(4, '0'))
        .join('')
        .toUpperCase()}>`

export function createFdf(values: Values, fileName?: string) {
  const fields = Object.entries(values)
    .map(([name, value]) => {
      const text = Array.isArray(value)
        ? `[${value.map(fdfString).join(' ')}]`
        : typeof value === 'boolean'
          ? `/${value ? 'Yes' : 'Off'}`
          : fdfString(value ?? '')

      return `<< /T ${fdfString(name)} /V ${text} >>`
    })
    .join('\n')

  return `%FDF-1.2\n1 0 obj\n<< /FDF << ${fileName ? `/F ${fdfString(fileName)} ` : ''}/Fields [\n${fields}\n] >> >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n`
}

type FdfValue = string | { name: string } | FdfValue[] | Map<string, FdfValue> | null

/** Reads the objects of an FDF file. Only the first object matters for form data. */
function parseFdfObject(source: string, start: number): [FdfValue, number] {
  let position = start

  const skip = () => {
    for (;;) {
      while (/\s/.test(source[position] ?? '')) {
        position += 1
      }

      if (source[position] !== '%') {
        return
      }

      while (position < source.length && !/[\r\n]/.test(source[position]!)) {
        position += 1
      }
    }
  }

  const decode = (bytes: string) =>
    bytes.startsWith('\u00fe\u00ff')
      ? Array.from({ length: Math.floor((bytes.length - 2) / 2) }, (_, index) =>
          String.fromCharCode(
            (bytes.charCodeAt(index * 2 + 2) << 8) | bytes.charCodeAt(index * 2 + 3),
          ),
        ).join('')
      : bytes

  function read(depth: number): FdfValue {
    if (depth > 50) {
      throw new PdfError('invalid', 'The FDF file is nested too deeply.')
    }

    skip()

    if (source.startsWith('<<', position)) {
      const map = new Map<string, FdfValue>()

      position += 2

      for (;;) {
        skip()

        if (source.startsWith('>>', position)) {
          position += 2
          return map
        }

        const key = read(depth + 1)

        if (key === null || typeof key !== 'object' || !('name' in key)) {
          throw new PdfError('invalid', 'The file is not a valid FDF document.')
        }

        map.set(key.name, read(depth + 1))
      }
    }

    const character = source[position]

    if (character === undefined) {
      throw new PdfError('invalid', 'The FDF file ends too early.')
    }

    if (character === '[') {
      const list: FdfValue[] = []

      position += 1

      for (;;) {
        skip()

        if (source[position] === ']') {
          position += 1
          return list
        }

        list.push(read(depth + 1))
      }
    }

    if (character === '<') {
      const end = source.indexOf('>', position)
      const hex = source.slice(position + 1, end === -1 ? undefined : end).replace(/\s/g, '')

      position = end === -1 ? source.length : end + 1

      return decode(
        (hex.match(/.{1,2}/g) ?? [])
          .map((pair) => String.fromCharCode(Number.parseInt(pair.padEnd(2, '0'), 16)))
          .join(''),
      )
    }

    if (character === '(') {
      let text = ''
      let level = 1

      position += 1

      while (level > 0 && position < source.length) {
        const current = source[position]!

        position += 1

        if (current === '\\') {
          const octal = /^[0-7]{1,3}/.exec(source.slice(position, position + 3))?.[0]

          if (octal) {
            text += String.fromCharCode(Number.parseInt(octal, 8))
            position += octal.length
          } else {
            const escaped = source[position]!
            const known = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' } as Record<string, string>

            text += known[escaped] ?? (/[\r\n]/.test(escaped) ? '' : escaped)
            position += 1
          }
        } else {
          level += current === '(' ? 1 : current === ')' ? -1 : 0
          text += level > 0 ? current : ''
        }
      }

      return decode(text)
    }

    if (character === '/') {
      const name = /^\/([^\s()<>[\]{}/%]*)/.exec(source.slice(position, position + 256))![1]!

      position += name.length + 1

      return {
        name: name.replace(/#([\da-f]{2})/gi, (_, code) =>
          String.fromCharCode(Number.parseInt(code, 16)),
        ),
      }
    }

    const token = /^[^\s()<>[\]{}/%]+(?:\s+\d+\s+R\b)?/.exec(source.slice(position, position + 256))

    if (!token) {
      throw new PdfError('invalid', 'The file is not a valid FDF document.')
    }

    position += token[0].length

    return null
  }

  return [read(0), position]
}

export function parseFdf(source: string): Values {
  const start = source.indexOf('<<', Math.max(0, source.indexOf(' obj')))
  const values: Values = {}

  if (!source.startsWith('%FDF') || start === -1) {
    throw new PdfError('invalid', 'The file is not a valid FDF document.')
  }

  const get = (value: FdfValue | undefined, key: string) =>
    value instanceof Map ? value.get(key) : undefined
  const [root] = parseFdfObject(source, start)

  const readFields = (list: FdfValue | undefined, prefix: string) => {
    if (!Array.isArray(list)) {
      return
    }

    list.forEach((item) => {
      const own = get(item, 'T')
      const name = [prefix, typeof own === 'string' ? own : ''].filter(Boolean).join('.')
      const value = get(item, 'V')

      if (typeof value === 'string') {
        values[name] = value
      } else if (Array.isArray(value)) {
        values[name] = value.filter((entry) => typeof entry === 'string')
      } else if (value && 'name' in value) {
        values[name] = value.name
      }

      readFields(get(item, 'Kids'), name)
    })
  }

  readFields(get(get(root, 'FDF'), 'Fields'), '')

  return values
}

/* CSV with one row of names and one of values, the way Acrobat exports it. */

/** Spreadsheets run cells that start with these characters as formulas. */
const csvCell = (value: string) => {
  const safe = /^[=+\-@\t\r]/.test(value) && Number.isNaN(Number(value)) ? `'${value}` : value

  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export const createFormCsv = (values: Values) =>
  `\ufeff${Object.keys(values).map(csvCell).join(',')}\r\n${Object.values(values)
    .map((value) => csvCell(toText(value)))
    .join(',')}\r\n`

export function parseFormJson(source: string): Values {
  let data: unknown

  try {
    data = JSON.parse(source)
  } catch (error) {
    throw new PdfError('invalid', 'The file is not valid JSON.', { cause: error })
  }

  const isValue = (value: unknown) =>
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    typeof value === 'number' ||
    (Array.isArray(value) && value.every((item) => typeof item === 'string'))

  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new PdfError('invalid', 'The file does not contain form data.')
  }

  return Object.fromEntries(
    Object.entries(data)
      .filter(([, value]) => isValue(value))
      .map(([name, value]) => [name, typeof value === 'number' ? String(value) : value]),
  )
}
