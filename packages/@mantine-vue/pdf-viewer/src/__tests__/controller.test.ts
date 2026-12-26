// @vitest-environment node
import { effectScope, nextTick } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { usePdfViewer, type UsePdfViewerOptions } from '../composables/use-pdf-viewer'
import {
  contentEngine,
  createField,
  createPdf,
  createSigner,
  engine,
  getRawText,
  openDocument,
  PNG,
  processor,
} from './fixtures'

const setup = async (
  texts = ['First page', 'Second page', 'Third page'],
  options: UsePdfViewerOptions = {},
) => {
  const scope = effectScope()
  const controller = scope.run(() => usePdfViewer({ engine, ...options }))!

  expect(await controller.open(await createPdf(texts))).toBe(true)

  return controller
}

const reopen = async (data: Uint8Array) => setupFrom(data)
const setupFrom = async (data: Uint8Array, options: UsePdfViewerOptions = {}) => {
  const controller = effectScope().run(() => usePdfViewer({ engine, ...options }))!

  expect(await controller.open(data)).toBe(true)
  await controller.annotations.loadAll()
  await controller.forms.load()

  return controller
}

describe('usePdfViewer', () => {
  it('opens a document and reports errors with a code', async () => {
    const { status, error, open, pageList, name } = await setup()

    expect(status.value).toBe('ready')
    expect(pageList.value.map(({ id }) => id)).toEqual(['original:0', 'original:1', 'original:2'])
    expect(name.value).toBe('document.pdf')
    expect(await open(new TextEncoder().encode('Not a document'))).toBe(false)
    expect(status.value).toBe('error')
    expect(error.value?.code).toBe('invalid')
  })

  it('adds, changes, removes and restores annotations', async () => {
    const { annotations, history, output, isDirty } = await setup()
    const [note] = annotations.add({
      type: 'note',
      pageId: 'original:0',
      text: 'Hello',
      rect: { x: 10, y: 10, width: 20, height: 20 },
    })

    expect(isDirty.value).toBe(true)
    annotations.update(note!.id, { text: 'Changed' })
    annotations.move([note!.id], 5, 5, 'drag')
    annotations.move([note!.id], 5, 5, 'drag')
    expect(annotations.get(note!.id)).toMatchObject({ text: 'Changed', rect: { x: 20, y: 20 } })
    history.undo()
    expect(annotations.get(note!.id)).toMatchObject({ rect: { x: 10, y: 10 } })
    history.redo()

    const copy = await reopen(await output.save())
    const [saved] = copy.annotations.all.value

    expect(saved).toMatchObject({ type: 'note', text: 'Changed' })
    copy.annotations.remove(saved!.id)
    expect(copy.annotations.all.value).toEqual([])
    expect((await reopen(await copy.output.save())).annotations.all.value).toEqual([])
    copy.history.undo()
    expect(copy.annotations.all.value).toHaveLength(1)
  })

  it('keeps comments with their replies and status', async () => {
    const { annotations, output } = await setup(undefined, { user: { id: 'ada', name: 'Ada' } })
    const [note] = annotations.add({
      type: 'note',
      pageId: 'original:0',
      text: 'Question',
      rect: { x: 10, y: 10, width: 20, height: 20 },
    })

    annotations.reply(note!.id, 'Answer', ['ben'])
    annotations.setStatus(note!.id, 'accepted')

    const copy = await reopen(await output.save())

    expect(copy.annotations.all.value[0]).toMatchObject({
      author: 'Ada',
      authorId: 'ada',
      status: 'accepted',
      replies: [{ text: 'Answer', author: 'Ada', mentions: ['ben'] }],
    })
  })

  it('organizes pages', async () => {
    const { pages, pageList, history, output } = await setup()

    pages.move('original:2', 0)
    pages.rotate('original:0')
    pages.duplicate('original:1')
    pages.insertBlank({ at: 0 })
    await pages.insertFrom(await createPdf(['Other', 'Unused']), { range: '1' })
    expect(pageList.value).toHaveLength(6)

    const document = await openDocument(await output.save())
    const texts = await Promise.all(
      [0, 1, 2, 3, 4, 5].map(async (index) => (await document.getText(index)).text),
    )

    expect(texts).toEqual(['', 'Third page', 'First page', 'Second page', 'Second page', 'Other'])
    expect((await document.getPageInfo(2)).rotation).toBe(90)

    for (let index = 0; index < 5; index += 1) {
      history.undo()
    }

    expect(pageList.value.map(({ id }) => id)).toEqual(['original:0', 'original:1', 'original:2'])
    expect(() => pages.remove(['original:0', 'original:1', 'original:2'])).toThrow(
      'at least one page',
    )
    expect((await pages.split({ every: 2 })).map((part) => part.pages)).toEqual([[0, 1], [2]])
  })

  it('fills in and designs forms', async () => {
    const { forms, output } = await setup()
    const rect = { x: 50, y: 500, width: 100, height: 20 }

    forms.add({ type: 'number', name: 'price', pageId: 'original:0', rect })
    forms.add({
      type: 'number',
      name: 'amount',
      pageId: 'original:0',
      rect: { ...rect, y: 470 },
      required: true,
    })
    forms.add({
      type: 'number',
      name: 'total',
      pageId: 'original:0',
      rect: { ...rect, y: 440 },
      calculation: { operation: 'expression', expression: '{price} * {amount}' },
    })
    forms.add({
      type: 'text',
      name: 'reason',
      pageId: 'original:0',
      rect: { ...rect, y: 410 },
      required: true,
      visibleWhen: { field: 'amount', operator: 'greater', value: '5' },
    })
    forms.setValue('price', '3')
    expect(forms.validate()).toEqual(['amount'])
    forms.setValue('amount', '4')
    expect(forms.values.value.total).toBe('12')
    expect(forms.validate()).toEqual([])
    forms.setValue('amount', '6')
    expect(forms.validate()).toEqual(['reason'])

    const copy = await reopen(await output.save())

    expect(copy.forms.values.value).toMatchObject({ price: '3', amount: '6', total: '18' })
    expect(copy.forms.validate()).toEqual(['reason'])
    copy.forms.setValue('amount', '2')
    expect(copy.forms.values.value.total).toBe('6')
    copy.forms.update('price', { name: 'cost' })
    expect(copy.forms.values.value).toMatchObject({ cost: '3', total: '6' })

    for (const format of ['json', 'fdf', 'csv'] as const) {
      expect(copy.forms.exportData(format)).toContain('cost')
    }

    copy.forms.reset()
    expect(copy.forms.importData('{"cost":"9","amount":"1","unknown":"x"}')).toBe(2)
    expect(copy.forms.values.value.cost).toBe('9')
  })

  it('searches and extracts text', async () => {
    const { search, text, view } = await setup(['Alpha beta', 'Nothing', 'beta BETA'])
    const matches = await search.run('beta', { from: 1 })

    expect(matches.map(({ pageIndex }) => pageIndex)).toEqual([0, 2, 2])
    expect(search.active.value?.pageIndex).toBe(2)
    expect(view.pageIndex.value).toBe(2)
    search.next()
    search.next()
    expect(search.active.value?.pageIndex).toBe(0)
    expect(await search.run('beta', { caseSensitive: true })).toHaveLength(2)
    expect(await search.run('[', { regex: true })).toEqual([])
    expect(search.status.value).toBe('invalid')
    expect((await text.extractText(['original:1']))[0]!.text).toBe('Nothing')
  })

  it('removes redacted text for good', async () => {
    const { security, output, history, annotations } = await setup(
      ['Call Bond at bond@example.com now'],
      { contentEngine },
    )
    const found = await security.findSensitive()

    expect(found).toMatchObject([{ kind: 'email', text: 'bond@example.com' }])
    await security.markRanges(found)
    expect(security.redactions.value).toHaveLength(1)
    expect(await security.applyRedactions()).toMatchObject({ count: 1 })
    expect(annotations.all.value).toEqual([])
    expect(history.canUndo()).toBe(false)

    const raw = await getRawText(await output.save())

    expect(raw).not.toContain('bond@example.com')
    expect(raw).toContain('Call')
  })

  it('edits the content of a page, and undoes it', async () => {
    const { content, history, text, pageList } = await setup(['Old words'], { contentEngine })
    const [object] = await content.getObjects('original:0')

    expect(object).toMatchObject({ type: 'text', text: 'Old words' })
    await content.edit([
      { type: 'setText', pageId: 'original:0', index: object!.index, text: 'New words' },
    ])
    expect((await text.getPageText(pageList.value[0]!)).text).toContain('New words')
    history.undo()
    expect((await text.getPageText(pageList.value[0]!)).text).toContain('Old words')
  })

  it('protects a document', async () => {
    const { security, output } = await setup()

    expect(() => security.protect({ userPassword: 'a', permissions: { print: false } })).toThrow(
      'owner password',
    )
    security.protect({
      userPassword: 'open',
      ownerPassword: 'owner',
      permissions: {
        print: false,
        modify: false,
        annotate: false,
        fillForms: false,
        assemble: false,
      },
    })

    const data = await output.save()
    const copy = effectScope().run(() => usePdfViewer({ engine }))!

    expect(await copy.open(data, { password: 'open' })).toBe(true)
    expect(copy.can('print')).toBe(false)
    expect(copy.can('copy')).toBe(true)
    expect(() => copy.annotations.add({ type: 'note', pageId: 'original:0' })).toThrow('permission')

    const asked = copy.open(data)

    await vi.waitFor(() => expect(copy.passwordRequest.value?.reason).toBe('required'))
    copy.passwordRequest.value!.submit('wrong')
    await vi.waitFor(() => expect(copy.passwordRequest.value?.reason).toBe('incorrect'))
    copy.passwordRequest.value!.submit('owner')
    expect(await asked).toBe(true)
    await copy.core.inspect()
    expect(copy.can('print')).toBe(true)
  })

  it('signs a document, and keeps the signature through later changes', async () => {
    const { signer, der: certificate } = await createSigner()
    const controller = await setup(['Contract'], { trustedCertificates: () => [certificate] })

    controller.annotations.add({
      type: 'note',
      pageId: 'original:0',
      text: 'Before',
      rect: { x: 10, y: 10, width: 20, height: 20 },
    })
    await controller.signatures.sign({
      signer,
      reason: 'Agreed',
      placement: { pageId: 'original:0', rect: { x: 50, y: 100, width: 150, height: 50 } },
    })
    expect(controller.signatures.verified.value).toMatchObject([
      { status: 'valid', reason: 'Agreed', coversWholeDocument: true },
    ])
    await controller.annotations.loadAll()
    controller.annotations.add({
      type: 'note',
      pageId: 'original:0',
      text: 'After',
      rect: { x: 50, y: 10, width: 20, height: 20 },
    })

    const data = await controller.output.save()

    expect(await processor.verify(data, { trustedCertificates: [certificate] })).toMatchObject([
      { intact: true, coversWholeDocument: false },
    ])
  })

  it('signs a protected document', async () => {
    const { signer, der: certificate } = await createSigner()
    const controller = await setup(['Contract'], { trustedCertificates: () => [certificate] })

    controller.security.protect({ userPassword: 'open', ownerPassword: 'owner' })
    await controller.signatures.sign({ signer })
    expect(controller.signatures.verified.value).toMatchObject([{ intact: true }])
    expect(
      await processor.inspect({ data: await controller.output.save(), password: 'open' }),
    ).toMatchObject({ encrypted: true })
  })

  it('places signatures into fields', async () => {
    const { forms, signatures } = await setup()

    forms.add({
      type: 'signature',
      name: 'sign',
      signer: 'ada',
      required: true,
      pageId: 'original:0',
      rect: { x: 50, y: 100, width: 150, height: 50 },
    })
    expect(signatures.signers.value).toEqual([{ signer: 'ada', total: 1, open: ['sign'] }])

    const saved = signatures.save({ kind: 'signature', image: PNG, width: 4, height: 2 })

    signatures.signField('sign', saved)
    expect(signatures.signers.value).toEqual([{ signer: 'ada', total: 1, open: [] }])
    expect(forms.validate()).toEqual([])
    expect(() =>
      signatures.save({
        kind: 'signature',
        image: 'https://example.com/a.png',
        width: 1,
        height: 1,
      }),
    ).toThrow('PNG or JPEG')
  })

  it('denies what is not permitted, and logs it', async () => {
    const controller = await setup(undefined, { permissions: { annotate: false, download: false } })
    const activity = vi.fn()

    controller.on('activity', activity)
    expect(() => controller.annotations.add({ type: 'rectangle', pageId: 'original:0' })).toThrow(
      'permission',
    )
    await expect(controller.output.save()).rejects.toMatchObject({ code: 'permission-denied' })
    expect(activity).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'denied', detail: 'download' }),
    )

    const viewer = await setup(undefined, { readOnly: true })

    expect(viewer.can('annotate')).toBe(false)
    expect(viewer.can('print')).toBe(true)
  })

  it('exchanges changes with another session', async () => {
    const data = await createPdf(['Shared'])
    const [a, b] = await Promise.all([setupFrom(data.slice()), setupFrom(data.slice())])

    a.on('change', ({ change, origin }) => {
      if (origin !== 'remote') {
        void b.applyRemoteChange(JSON.parse(JSON.stringify(change)))
      }
    })

    const [note] = a.annotations.add({
      type: 'note',
      pageId: 'original:0',
      text: 'Hi',
      rect: { x: 1, y: 1, width: 20, height: 20 },
    })

    b.annotations.add({
      type: 'note',
      pageId: 'original:0',
      text: 'Own',
      rect: { x: 50, y: 1, width: 20, height: 20 },
    })
    a.annotations.update(note!.id, { text: 'Hello' })
    await nextTick()
    expect(b.annotations.all.value.map(({ text }) => text)).toEqual(['Hello', 'Own'])
    a.history.undo()
    a.history.undo()
    await nextTick()
    expect(b.annotations.all.value.map(({ text }) => text)).toEqual(['Own'])
  })

  it('restores a draft', async () => {
    const stored = new Map()
    const drafts = {
      load: async (key: string) => stored.get(key) ?? null,
      save: async (key: string, draft: unknown) => void stored.set(key, structuredClone(draft)),
      remove: async (key: string) => void stored.delete(key),
    }
    const data = await createPdf(['Draft'])
    const first = await setupFrom(data.slice(), { drafts })

    expect(await first.drafts.find()).toBeNull()
    first.annotations.add({
      type: 'note',
      pageId: 'original:0',
      text: 'Unsaved',
      rect: { x: 1, y: 1, width: 20, height: 20 },
    })
    await first.pages.insertFrom(await createPdf(['Added']))
    await first.drafts.save()

    const second = await setupFrom(data.slice(), { drafts })

    expect(await second.drafts.find()).toMatchObject({ savedAt: expect.any(String) })
    expect(await second.drafts.restore()).toBe(true)
    expect(second.pageList.value).toHaveLength(2)
    expect(second.annotations.all.value).toMatchObject([{ text: 'Unsaved' }])
    await second.output.save()
    await vi.waitFor(() => expect(stored.size).toBe(0))
  })

  it('fills a field of the file and keeps check boxes', async () => {
    const { forms, output } = await setup()

    forms.add({
      ...createField({ type: 'checkbox', name: 'agree' }),
      widgets: undefined,
      id: 'agree',
      type: 'checkbox',
      pageId: 'original:0',
      rect: { x: 10, y: 10, width: 16, height: 16 },
    } as never)
    forms.setValue('agree', true)

    const copy = await reopen(await output.save())

    expect(copy.forms.values.value.agree).toBe(true)
    copy.forms.setValue('agree', false)
    expect((await reopen(await copy.output.save())).forms.values.value.agree).toBe(false)
  })
})
