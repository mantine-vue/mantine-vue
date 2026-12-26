import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PDF, rgb } from '@libpdf/core'
import { createDocumentState } from '../../../packages/@mantine-vue/pdf-viewer/src/core/state'
import { createLibPdfProcessor } from '../../../packages/@mantine-vue/pdf-viewer/src/engine/libpdf/index'
import type {
  PdfDocumentState,
  PdfFormField,
  PdfOutlineItem,
  PdfPage,
} from '../../../packages/@mantine-vue/pdf-viewer/src/types'

/**
 * Creates the documents of the demos and end-to-end tests: `yarn tsx apps/mantine.dev/scripts/pdf-samples.ts`.
 *
 * All people, companies and numbers are made up.
 */
const target = join(dirname(fileURLToPath(import.meta.url)), '../public/pdf')
const processor = createLibPdfProcessor()
const DATE = '2026-01-15T09:00:00.000Z'

const color = (hex: string) =>
  rgb(
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  )
const INK = color('#212529')
const MUTED = color('#495057')
const ACCENT = color('#1864ab')

type Page = ReturnType<PDF['addPage']>

/** Breaks a text into lines of roughly the width of the page. */
function wrap(text: string, length = 88) {
  const lines: string[] = []
  let line = ''

  for (const word of text.split(' ')) {
    if (`${line} ${word}`.length > length) {
      lines.push(line)
      line = word
    } else {
      line = line ? `${line} ${word}` : word
    }
  }

  return [...lines, line]
}

function write(
  page: Page,
  text: string,
  y: number,
  { size = 11, x = 60, bold = false, fill = INK, gap = 1.5, length = 88 } = {},
) {
  let top = y

  for (const line of wrap(text, Math.round((length * 11) / size))) {
    page.drawText(line, {
      x,
      y: top,
      size,
      color: fill,
      font: bold ? 'Helvetica-Bold' : 'Helvetica',
    } as never)
    top -= size * gap
  }

  return top
}

const createPages = (count: number): PdfPage[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `main:${index}`,
    source: 'main',
    index,
    rotation: 0,
  }))

async function save(name: string, pdf: PDF, state: Partial<PdfDocumentState> = {}) {
  const data = await processor.write({
    sources: { main: { data: await pdf.save() } },
    state: createDocumentState({
      source: 'main',
      pages: createPages(pdf.getPageCount()),
      ...state,
    }),
    date: '2026-01-15',
  })

  await writeFile(join(target, name), data)
}

const field = (
  name: string,
  type: PdfFormField['type'],
  page: number,
  [x, y, width, height]: [number, number, number, number],
  changes: Partial<PdfFormField> = {},
): PdfFormField => ({
  id: name,
  name,
  type,
  widgets: [{ id: `${name}-0`, pageId: `main:${page}`, rect: { x, y, width, height } }],
  style: {
    fontSize: 11,
    color: '#212529',
    background: null,
    borderColor: '#adb5bd',
    borderWidth: 1,
    align: 'left',
  },
  ...changes,
})

const bookmark = (
  title: string,
  page: number,
  children: PdfOutlineItem[] = [],
): PdfOutlineItem => ({
  id: title,
  title,
  pageId: `main:${page}`,
  top: 800,
  expanded: true,
  children,
})

/* Service agreement with a form and signature fields */

const CLAUSES: [string, string[]][] = [
  [
    '1. Subject of the agreement',
    [
      'The provider supplies the client with maintenance and support for the software that is listed in the order form. The services include the correction of errors, the delivery of updates and answers to technical questions by email.',
      'Additional work, such as the development of new functions or training on site, needs a separate order. The provider states the expected costs before the work begins.',
    ],
  ],
  [
    '2. Response times',
    [
      'Errors that prevent the use of the software are answered within four hours on working days. All other requests are answered within two working days.',
      'Working days are Monday to Friday from 9:00 to 17:00, except public holidays at the place of the provider.',
    ],
  ],
  [
    '3. Payment',
    [
      'The fee is due within 30 days after the invoice was received. The provider may adjust the fee once a year with a notice of three months.',
      'If a payment is late by more than 30 days, the provider may suspend the services until it was received.',
    ],
  ],
  [
    '4. Confidentiality',
    [
      'Both parties keep all information confidential that they receive while they work together, and use it only for the purpose of this agreement. This duty continues for three years after the agreement ended.',
    ],
  ],
  [
    '5. Liability',
    [
      'The provider is liable without limits for damage that was caused on purpose or by gross negligence. In all other cases, the liability is limited to the fee of one year.',
    ],
  ],
  [
    '6. Term and termination',
    [
      'The agreement starts on the date of the last signature and runs for one year. It is extended by one more year unless it is terminated with a notice of 60 days.',
    ],
  ],
]

function createAgreement(changes: (text: string) => string = (text) => text) {
  const pdf = PDF.create()
  const cover = pdf.addPage({ width: 595, height: 842 })

  cover.drawRectangle({ x: 0, y: 742, width: 595, height: 100, color: color('#e7f5ff') })
  write(cover, 'Service agreement', 785, { size: 26, bold: true, fill: ACCENT })
  write(cover, 'Maintenance and support of software', 758, { size: 12, fill: MUTED })
  write(
    cover,
    'This agreement is concluded between Northwind Software Ltd. (the provider) and the client named below. Please fill in the form, check the total and sign on the last page.',
    705,
  )

  for (const [text, y] of [
    ['Client', 640],
    ['Email', 600],
    ['Start date', 560],
    ['Plan', 520],
    ['Users', 480],
    ['Price per user', 440],
    ['Total per month', 400],
    ['Invoices', 345],
  ] as const) {
    write(cover, text, y + 7)
  }

  write(cover, 'by email', 352, { x: 222 })
  write(cover, 'on paper', 352, { x: 322 })
  write(cover, 'I have read the terms on the following pages.', 303, { x: 222 })
  write(cover, 'Questions? Visit https://mantine-vue.dev', 80, { size: 10, fill: ACCENT })

  let page = pdf.addPage({ width: 595, height: 842 })
  let y = 780
  const pages: Record<string, number> = {}

  for (const [title, paragraphs] of CLAUSES) {
    if (y < 300) {
      page = pdf.addPage({ width: 595, height: 842 })
      y = 780
    }

    pages[title] = pdf.getPageCount() - 1
    y = write(page, title, y, { size: 15, bold: true, fill: ACCENT }) - 6

    for (const paragraph of paragraphs) {
      y = write(page, changes(paragraph), y, { gap: 1.6 }) - 8
    }

    y -= 14
  }

  const last = pdf.addPage({ width: 595, height: 842 })

  write(last, 'Signatures', 780, { size: 15, bold: true, fill: ACCENT })
  write(last, 'Both parties agree to the terms of this document.', 752)
  write(last, 'For the client', 690, { fill: MUTED })
  write(last, 'For the provider', 690, { x: 320, fill: MUTED })
  last.drawLine({ start: { x: 60, y: 610 }, end: { x: 275, y: 610 }, color: MUTED, thickness: 0.7 })
  last.drawLine({
    start: { x: 320, y: 610 },
    end: { x: 535, y: 610 },
    color: MUTED,
    thickness: 0.7,
  })

  return { pdf, pages, last: pdf.getPageCount() - 1 }
}

async function writeAgreement() {
  const { pdf, pages, last } = createAgreement()
  const fields: PdfFormField[] = [
    field('client', 'text', 0, [200, 640, 300, 24], {
      label: 'Name of the client',
      required: true,
    }),
    field('email', 'text', 0, [200, 600, 300, 24], {
      label: 'Email address',
      required: true,
      validation: {
        pattern: '[^@\\s]+@[^@\\s]+\\.[^@\\s]+',
        message: 'Enter a valid email address.',
      },
    }),
    field('startDate', 'date', 0, [200, 560, 140, 24], {
      label: 'Start date',
      format: { kind: 'date', pattern: 'yyyy-mm-dd' },
    }),
    field('plan', 'dropdown', 0, [200, 520, 180, 24], {
      label: 'Plan',
      options: [
        { value: 'basic', label: 'Basic' },
        { value: 'business', label: 'Business' },
        { value: 'enterprise', label: 'Enterprise' },
      ],
      defaultValue: 'business',
    }),
    field('users', 'number', 0, [200, 480, 100, 24], {
      label: 'Number of users',
      validation: { min: 1, max: 1000 },
      defaultValue: '10',
    }),
    field('price', 'number', 0, [200, 440, 100, 24], {
      label: 'Price per user',
      defaultValue: '12.5',
      format: { kind: 'number', decimals: 2 },
    }),
    field('total', 'number', 0, [200, 400, 100, 24], {
      label: 'Total per month',
      readOnly: true,
      format: { kind: 'number', decimals: 2 },
      calculation: { operation: 'expression', expression: '{users} * {price}' },
    }),
    field('invoices', 'radio', 0, [200, 349, 14, 14], {
      label: 'Invoices',
      defaultValue: 'email',
      widgets: [
        {
          id: 'invoices-0',
          pageId: 'main:0',
          rect: { x: 200, y: 349, width: 14, height: 14 },
          value: 'email',
        },
        {
          id: 'invoices-1',
          pageId: 'main:0',
          rect: { x: 300, y: 349, width: 14, height: 14 },
          value: 'paper',
        },
      ],
    }),
    field('accepted', 'checkbox', 0, [200, 300, 14, 14], {
      label: 'Terms accepted',
      required: true,
    }),
    field('clientSignature', 'signature', last, [60, 612, 215, 60], {
      label: 'Signature of the client',
      signer: 'Client',
      required: true,
    }),
    field('providerSignature', 'signature', last, [320, 612, 215, 60], {
      label: 'Signature of the provider',
      signer: 'Provider',
    }),
  ]

  await save('agreement.pdf', pdf, {
    fields: Object.fromEntries(
      fields.map((item, index) => [item.id, { ...item, tabIndex: index }]),
    ),
    annotations: {
      link: {
        id: 'link',
        type: 'link',
        pageId: 'main:0',
        rect: { x: 118, y: 76, width: 130, height: 14 },
        link: { type: 'url', url: 'https://mantine-vue.dev' },
        style: {
          color: '#1864ab',
          fill: null,
          opacity: 1,
          strokeWidth: 0,
          dash: null,
          cloudy: false,
          lineEndings: ['none', 'none'],
          fontSize: 12,
          fontFamily: 'sans',
          bold: false,
          italic: false,
          align: 'left',
        },
      },
    },
    outline: [
      bookmark('Order form', 0),
      bookmark(
        'Terms',
        1,
        CLAUSES.map(([title]) => bookmark(title, pages[title]!)),
      ),
      bookmark('Signatures', last),
    ],
    metadata: {
      title: 'Service agreement',
      author: 'Northwind Software Ltd.',
      subject: 'Maintenance and support',
      createdAt: DATE,
    },
  })

  const updated = createAgreement((text) =>
    text
      .replace('within four hours on working days', 'within two hours on working days')
      .replace('within 30 days after the invoice', 'within 14 days after the invoice')
      .replace('the fee of one year', 'the fee of two years')
      .replace(' This duty continues for three years after the agreement ended.', ''),
  )

  await save('agreement-revised.pdf', updated.pdf, {
    metadata: { title: 'Service agreement, revised', createdAt: DATE },
  })
}

/* Report with charts */

async function writeReport() {
  const pdf = PDF.create()
  const cover = pdf.addPage({ width: 595, height: 842 })

  cover.drawRectangle({ x: 0, y: 0, width: 595, height: 842, color: color('#e7f5ff') })
  write(cover, 'Annual report', 520, { size: 40, bold: true, fill: ACCENT })
  write(cover, 'Northwind Energy, 2025', 480, { size: 18, fill: MUTED })

  const chapters = [
    'Letter to the shareholders',
    'Results',
    'Markets',
    'Employees',
    'Environment',
    'Outlook',
  ]
  const texts = [
    'The year was shaped by a growing demand for renewable energy. The company connected more wind farms to the grid than in any year before, and invested in the storage of energy.',
    'Revenue increased in all regions. The margin improved since the costs of maintenance went down, and older plants were replaced earlier than planned.',
    'The company expects that the demand keeps growing. The largest risk is the time that permits for new power lines take in some of the markets.',
  ]

  chapters.forEach((chapter, index) => {
    for (const part of [0, 1]) {
      const page = pdf.addPage({ width: 595, height: 842 })
      let y =
        part === 0 ? write(page, chapter, 770, { size: 22, bold: true, fill: ACCENT }) - 12 : 780

      for (let paragraph = 0; paragraph < 3; paragraph += 1) {
        y = write(page, texts[(paragraph + index + part) % 3]!, y, { gap: 1.6 }) - 10
      }

      y -= 20
      write(
        page,
        part === 0 ? 'Revenue by quarter in million euros' : 'Energy produced in gigawatt hours',
        y,
        { bold: true },
      )
      y -= 24

      for (let bar = 0; bar < 6; bar += 1) {
        const width = 120 + ((index * 53 + bar * 71 + part * 37) % 240)

        page.drawRectangle({
          x: 130,
          y: y - bar * 34,
          width,
          height: 22,
          color: color(bar % 2 ? '#74c0fc' : '#1c7ed6'),
        })
        write(page, `${2020 + bar}`, y + 6 - bar * 34, { x: 80, size: 10, fill: MUTED })
        write(page, String(width), y + 6 - bar * 34, { x: 138 + width, size: 10 })
      }
    }
  })

  await save('report.pdf', pdf, {
    outline: [
      bookmark('Cover', 0),
      ...chapters.map((title, index) => bookmark(title, index * 2 + 1)),
    ],
    metadata: {
      title: 'Annual report 2025',
      author: 'Northwind Energy',
      keywords: ['report', 'energy'],
      createdAt: DATE,
    },
    decorations: [
      {
        id: 'numbers',
        kind: 'pageNumber',
        text: '{page} / {pages}',
        position: 'bottom-center',
        pages: '2-13',
        color: '#495057',
        opacity: 1,
        fontSize: 9,
        rotation: 0,
        margin: 28,
      },
    ],
  })
}

/* Floor plan at a scale of 1:100 */

async function writeFloorPlan() {
  const pdf = PDF.create()
  const page = pdf.addPage({ width: 842, height: 595 })
  /** Points for each meter. */
  const meter = 28.3465
  const [left, bottom] = [80, 120]
  const line = (x1: number, y1: number, x2: number, y2: number, thickness = 3) =>
    page.drawLine({
      start: { x: left + x1 * meter, y: bottom + y1 * meter },
      end: { x: left + x2 * meter, y: bottom + y2 * meter },
      color: INK,
      thickness,
    })

  line(0, 0, 20, 0)
  line(20, 0, 20, 13)
  line(20, 13, 0, 13)
  line(0, 13, 0, 0)
  line(8, 0, 8, 5)
  line(8, 6, 8, 13)
  line(8, 7.5, 13, 7.5)
  line(14, 7.5, 20, 7.5)
  line(14, 0, 14, 5.5)
  line(3, 0, 5, 0, 7)
  line(10, 13, 13, 13, 7)
  line(16, 13, 18, 13, 7)

  for (const [name, x, y] of [
    ['Workshop', 2.6, 6.3],
    ['Office', 10, 3.4],
    ['Kitchen', 16, 3.4],
    ['Meeting room', 12.2, 10],
  ] as const) {
    write(page, name, bottom + y * meter, { x: left + x * meter, size: 13 })
  }

  write(page, 'Ground floor, scale 1:100', 60, { x: 80, size: 14, bold: true })
  write(page, 'Drawing A-101, revision C', 40, { x: 80, size: 10, fill: MUTED })
  await save('floor-plan.pdf', pdf, { metadata: { title: 'Ground floor', createdAt: DATE } })
}

/* Record with personal data for the redaction */

async function writeRecord() {
  const pdf = PDF.create()
  const page = pdf.addPage({ width: 595, height: 842 })

  write(page, 'Patient record', 775, { size: 22, bold: true, fill: ACCENT })

  let y = 735

  for (const [label, value] of [
    ['Name', 'Jordan Example'],
    ['Born', '1984-07-12'],
    ['Phone', '+1 202 555 0143'],
    ['Email', 'jordan@example.com'],
    ['Social security number', '078-05-1120'],
    ['Account', 'DE89 3704 0044 0532 0130 00'],
  ] as const) {
    write(page, label, y, { fill: MUTED })
    write(page, value, y, { x: 210 })
    y -= 22
  }

  y -= 14
  y = write(page, 'Findings', y, { size: 15, bold: true, fill: ACCENT }) - 4

  for (const text of [
    'Jordan Example came to the practice with pain in the left knee that started two weeks ago after a long run. There is no swelling, and the knee can be moved freely.',
    'An x-ray showed no damage. Physical therapy twice a week was recommended, and no running for one month. A follow-up was arranged for the end of the month.',
    'Questions can be sent to records@example.org or answered by phone at +1 202 555 0178.',
  ]) {
    y = write(page, text, y, { gap: 1.6 }) - 8
  }

  await save('record.pdf', pdf, {
    metadata: { title: 'Patient record', author: 'Example practice', createdAt: DATE },
  })
}

await mkdir(target, { recursive: true })
await Promise.all([writeAgreement(), writeReport(), writeFloorPlan(), writeRecord()])
