// @vitest-environment node
import { bench, describe } from 'vitest'
import { effectScope } from 'vue'
import { usePdfViewer, type PdfAnnotationInput } from '@mantine-vue/pdf-viewer'
import {
  createPdf,
  createPages,
  engine,
  processor,
} from '../../packages/@mantine-vue/pdf-viewer/src/__tests__/fixtures'
import { diffLists } from '../../packages/@mantine-vue/pdf-viewer/src/core/diff'
import {
  createLayout,
  getVisiblePages,
} from '../../packages/@mantine-vue/pdf-viewer/src/core/layout'
import {
  createSearchPattern,
  findInText,
} from '../../packages/@mantine-vue/pdf-viewer/src/core/search'

const options = { iterations: 10, time: 300, warmupIterations: 2 }
const texts = Array.from({ length: 1000 }, (_, index) => `Page ${index} of a long document`)
const file = await createPdf(texts)
const pages = createPages(1000, 'original')

const open = async () => {
  const controller = effectScope().run(() => usePdfViewer({ engine }))!

  await controller.open(file.slice())

  return controller
}
const createAnnotations = (count: number): PdfAnnotationInput[] =>
  Array.from({ length: count }, (_, index) => ({
    type: 'rectangle',
    pageId: pages[index % pages.length]!.id,
    rect: { x: 10, y: 10, width: 50, height: 50 },
  }))

describe('layout', () => {
  const layout = {
    sizes: Array.from({ length: 10_000 }, () => ({ width: 595, height: 842 })),
    scale: 1.5,
    spread: 'single' as const,
    scrollMode: 'vertical' as const,
    current: 0,
    gap: 16,
    padding: 16,
    viewport: { width: 1200, height: 800 },
  }
  const result = createLayout(layout)

  bench('place 10,000 pages', () => void createLayout(layout), options)
  bench(
    'find the visible ones',
    () => void getVisiblePages(result, { left: 0, top: 4_000_000, width: 1200, height: 800 }, 600),
    options,
  )
})

describe('text', () => {
  const text = 'The quick brown fox jumps over the lazy dog. '.repeat(20_000)
  const words = text.split(' ')

  bench(
    'search 900,000 characters',
    () => void findInText(text, createSearchPattern('lazy dog')!),
    options,
  )
  bench(
    'compare 180,000 words with one change',
    () => void diffLists(words, [...words.slice(0, 5000), 'new', ...words.slice(5001)]),
    options,
  )
})

const controller = await open()

controller.annotations.add(createAnnotations(5000))

describe('document with 1,000 pages', () => {
  bench('open', async () => void (await open()), options)
  bench(
    'add an annotation to 5,000 others, and undo it',
    () => {
      controller.annotations.add(createAnnotations(1))
      void controller.annotations.all.value.length
      controller.history.undo()
    },
    options,
  )
  bench(
    'write 1,000 annotations',
    async () => {
      const other = await open()

      other.annotations.add(createAnnotations(1000))
      await other.output.getBytes()
    },
    { ...options, iterations: 3 },
  )
  bench('inspect', async () => void (await processor.inspect({ data: file })), options)
})
