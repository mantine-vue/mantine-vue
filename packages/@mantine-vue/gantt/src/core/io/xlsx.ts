import type { GanttTable, GanttTableValue } from './table'
import { childText, escapeXml, findChild, findChildren, parseXml, type XmlElement } from './xml'
import { createZip, readZip } from './zip'

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const RELATIONS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'

/** Days between 1899-12-30 and 1970-01-01. */
const EXCEL_EPOCH = 25_569

const getColumnName = (index: number): string =>
  (index >= 26 ? getColumnName(Math.floor(index / 26) - 1) : '') +
  String.fromCharCode(65 + (index % 26))

/** Style ids of `styles.xml`. The bold twin of a style follows five behind. */
const STYLES = { text: 1, number: 2, date: 3, datetime: 4, percent: 5 } as const
const HEADER_STYLE = 11
const MAX_INDENT = 15

/** Excel workbook with typed cells, a fixed header and an outline for the hierarchy. */
export async function toXlsx(tables: readonly GanttTable[]): Promise<Uint8Array> {
  const names = tables.map(({ name }, index) => {
    const cleaned =
      name
        .replace(/[[\]:*?/\\]/g, ' ')
        .trim()
        .slice(0, 28) || 'Sheet'

    return tables.findIndex((other) => other.name === name) < index
      ? `${cleaned} ${index}`
      : cleaned
  })
  // One style per depth, since the indentation of a cell is part of its style.
  let depth = 0
  for (const { rows } of tables) {
    for (const { level } of rows) {
      depth = Math.min(MAX_INDENT, Math.max(depth, level))
    }
  }
  const formats = ['0', '0', '4', '14', '164', '9']
  const indentStyle = (level: number, bold: boolean) =>
    HEADER_STYLE + 1 + Math.min(level, depth) * 2 + (bold ? 1 : 0)

  const createSheet = ({ columns, rows }: GanttTable) => {
    const createCell = (
      value: GanttTableValue,
      column: number,
      row: number,
      level: number,
      bold: boolean,
    ) => {
      const reference = `${getColumnName(column)}${row}`
      const { type, id } = columns[column]
      const style = id === 'name' ? indentStyle(level, bold) : STYLES[type] + (bold ? 5 : 0)

      if (value === null || value === '') {
        return ''
      }

      if (typeof value === 'number') {
        const number =
          type === 'date' || type === 'datetime'
            ? value / 86_400_000 + EXCEL_EPOCH
            : type === 'percent'
              ? value / 100
              : value

        return `<c r="${reference}" s="${style}"><v>${number}</v></c>`
      }

      return `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
    }

    const last = `${getColumnName(columns.length - 1)}${rows.length + 1}`

    return `${XML}<worksheet xmlns="${MAIN}"><sheetPr><outlinePr summaryBelow="0"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15" outlineLevelRow="7"/><cols>${columns
      .map(
        ({ width = 120 }, index) =>
          `<col min="${index + 1}" max="${index + 1}" width="${Math.round((width / 7) * 100) / 100}" customWidth="1"/>`,
      )
      .join('')}</cols><sheetData><row r="1">${columns
      .map(
        ({ header }, index) =>
          `<c r="${getColumnName(index)}1" s="${HEADER_STYLE}" t="inlineStr"><is><t>${escapeXml(header)}</t></is></c>`,
      )
      .join('')}</row>${rows
      .map(
        ({ values, level, bold = false }, index) =>
          `<row r="${index + 2}"${level > 0 ? ` outlineLevel="${Math.min(level, 7)}"` : ''}>${values
            .map((value, column) => createCell(value, column, index + 2, level, bold))
            .join('')}</row>`,
      )
      .join('')}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`
  }

  const cellStyles = [
    ...formats.map((format) => `<xf numFmtId="${format}" fontId="0" applyNumberFormat="1"/>`),
    ...formats
      .slice(1)
      .map((format) => `<xf numFmtId="${format}" fontId="1" applyNumberFormat="1" applyFont="1"/>`),
    '<xf numFmtId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/>',
    ...Array.from({ length: depth + 1 }, (_, level) =>
      [0, 1].map(
        (font) =>
          `<xf numFmtId="0" fontId="${font}" applyFont="1" applyAlignment="1"><alignment horizontal="left" indent="${level}"/></xf>`,
      ),
    ).flat(),
  ]

  return createZip({
    '[Content_Types].xml': `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${tables
      .map(
        (_, index) =>
          `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
      )
      .join('')}</Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELATIONS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${XML}<workbook xmlns="${MAIN}" xmlns:r="${RELATIONS}"><sheets>${names
      .map(
        (name, index) =>
          `<sheet name="${escapeXml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
      )
      .join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${XML}<Relationships xmlns="${PACKAGE}/relationships">${tables
      .map(
        (_, index) =>
          `<Relationship Id="rId${index + 1}" Type="${RELATIONS}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
      )
      .join(
        '',
      )}<Relationship Id="rId${tables.length + 1}" Type="${RELATIONS}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${XML}<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9ECEF"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="${cellStyles.length}">${cellStyles.join('')}</cellXfs></styleSheet>`,
    ...Object.fromEntries(
      tables.map((table, index) => [`xl/worksheets/sheet${index + 1}.xml`, createSheet(table)]),
    ),
  })
}

const getColumnIndex = (reference: string) =>
  [...reference.replace(/\d+$/, '')].reduce(
    (result, letter) => result * 26 + letter.charCodeAt(0) - 64,
    0,
  ) - 1

const getAllText = (element: XmlElement | undefined): string =>
  element
    ? element.name === 't'
      ? element.text
      : element.name === 'rPh'
        ? ''
        : element.children.map(getAllText).join('')
    : ''

/** Built-in date formats of Excel. */
const isDateFormat = (id: number, custom: ReadonlyMap<number, string>) => {
  const code = custom.get(id)?.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')

  return code !== undefined
    ? /[dmyh]/i.test(code)
    : (id >= 14 && id <= 22) || (id >= 45 && id <= 47)
}

/** Cells of the first sheet of an Excel workbook. Dates are written as `2030-04-12 09:30`. */
export async function parseXlsx(bytes: Uint8Array): Promise<string[][]> {
  const files = await readZip(bytes)
  const read = (name: string) => (files.has(name) ? parseXml(files.get(name)!) : undefined)
  const workbook = read('xl/workbook.xml')
  const relations = read('xl/_rels/workbook.xml.rels')
  const [first] = findChild(workbook, 'sheets')?.children ?? []
  const target = findChildren(relations, 'Relationship').find(
    ({ attributes }) => attributes.Id === first?.attributes['r:id'],
  )?.attributes.Target
  const sheet = read(
    target
      ? target.startsWith('/')
        ? target.slice(1)
        : `xl/${target}`
      : 'xl/worksheets/sheet1.xml',
  )

  if (!sheet) {
    throw new Error('The workbook does not contain a sheet')
  }

  const shared = findChildren(read('xl/sharedStrings.xml'), 'si').map(getAllText)
  const styles = read('xl/styles.xml')
  const custom = new Map(
    findChildren(findChild(styles, 'numFmts'), 'numFmt').map(({ attributes }) => [
      Number(attributes.numFmtId),
      attributes.formatCode,
    ]),
  )
  const formats = findChildren(findChild(styles, 'cellXfs'), 'xf').map(({ attributes }) =>
    Number(attributes.numFmtId ?? 0),
  )

  return findChildren(findChild(sheet, 'sheetData'), 'row').map((row) => {
    const cells: string[] = []

    findChildren(row, 'c').forEach((cell, position) => {
      const { r, t, s } = cell.attributes
      const index = r ? getColumnIndex(r) : position
      if (!Number.isInteger(index) || index < 0 || index >= 16384) {
        throw new Error('Invalid Excel column reference')
      }

      const numeric = !t || t === 'n'
      const value = childText(cell, 'v')
      const format = formats[Number(s ?? 0)] ?? 0
      let text = value ?? ''

      if (t === 's') {
        text = shared[Number(value)] ?? ''
      } else if (t === 'inlineStr') {
        text = getAllText(findChild(cell, 'is'))
      } else if (value !== undefined && numeric && isDateFormat(format, custom)) {
        text = new Date(Math.round((Number(value) - EXCEL_EPOCH) * 1440) * 60_000)
          .toISOString()
          .slice(0, 16)
          .replace('T', ' ')
          .replace(' 00:00', '')
      } else if (value !== undefined && numeric && (format === 9 || format === 10)) {
        text = String(Math.round(Number(value) * 10_000) / 100)
      }

      while (cells.length < index) {
        cells.push('')
      }

      cells[index] = text
    })

    return cells
  })
}
