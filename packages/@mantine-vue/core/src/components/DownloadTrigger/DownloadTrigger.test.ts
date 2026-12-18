import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest'
import { h, nextTick } from 'vue'
import { render, waitFor } from '@mantine-vue-tests/core'
import { Button } from '../Button'
import { DownloadTrigger, type DownloadTriggerPayload } from './index'

const createObjectURL = vi.fn((_obj: Blob | MediaSource): string => 'blob:mock-url')
const revokeObjectURL = vi.fn((_url: string) => {})
const originalCreate = URL.createObjectURL
const originalRevoke = URL.revokeObjectURL
let clickSpy: MockInstance
let lastDownload: string | undefined

beforeAll(() => {
  ;(URL as any).createObjectURL = createObjectURL
  ;(URL as any).revokeObjectURL = revokeObjectURL
  clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function mockClick(this: HTMLAnchorElement) {
      lastDownload = this.download
    })
})

afterAll(() => {
  ;(URL as any).createObjectURL = originalCreate
  ;(URL as any).revokeObjectURL = originalRevoke
  clickSpy.mockRestore()
})

beforeEach(() => {
  createObjectURL.mockClear()
  revokeObjectURL.mockClear()
  clickSpy.mockClear()
  lastDownload = undefined
})

/** Renders a `Button` trigger and returns the latest slot payload. */
function renderTrigger(
  props: Record<string, any>,
  onRender?: (payload: DownloadTriggerPayload) => void,
) {
  let payload!: DownloadTriggerPayload
  const result = render(() =>
    h(DownloadTrigger, props as any, {
      default: (slotProps: DownloadTriggerPayload) => {
        payload = slotProps
        onRender?.(slotProps)
        return h(
          Button,
          { onClick: slotProps.download, loading: slotProps.loading },
          () => 'Download',
        )
      },
    }),
  )
  return {
    ...result,
    button: () => result.container.querySelector('button')!,
    payload: () => payload,
  }
}

/** Calls `download` and returns the promise of the async download chain. */
function downloadAndCapturePromise(download: () => void) {
  const finallySpy = vi.spyOn(Promise.prototype, 'finally')
  try {
    download()
    return finallySpy.mock.results[finallySpy.mock.results.length - 1].value as Promise<void>
  } finally {
    finallySpy.mockRestore()
  }
}

const click = async (element: HTMLElement) => {
  element.click()
  await nextTick()
}

describe('@mantine-vue/core/DownloadTrigger', () => {
  it('has correct name', () => {
    expect((DownloadTrigger as any).name).toBe('DownloadTrigger')
  })

  it('renders the trigger returned from the default slot', () => {
    const { button } = renderTrigger({ data: 'test' })
    expect(button().textContent).toBe('Download')
  })

  it('downloads string data as a Blob when triggered', async () => {
    const { button } = renderTrigger({
      data: 'hello',
      fileName: 'greeting.txt',
      mimeType: 'text/plain',
    })
    await click(button())

    expect(createObjectURL).toHaveBeenCalledTimes(1)
    const blob = createObjectURL.mock.calls[0][0] as Blob
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('text/plain')
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(lastDownload).toBe('greeting.txt')
  })

  it('downloads a Blob directly without re-wrapping', async () => {
    const blob = new Blob(['content'], { type: 'application/json' })
    const { button } = renderTrigger({ data: blob, fileName: 'data.json' })
    await click(button())

    expect(createObjectURL).toHaveBeenCalledWith(blob)
    expect(lastDownload).toBe('data.json')
  })

  it('revokes the object URL 1000ms after the download', () => {
    vi.useFakeTimers()
    try {
      const { button } = renderTrigger({ data: 'hello', fileName: 'greeting.txt' })
      button().click()
      expect(createObjectURL).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(999)
      expect(revokeObjectURL).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1)
      expect(revokeObjectURL).toHaveBeenCalledTimes(1)
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url')
    } finally {
      vi.useRealTimers()
    }
  })

  it('uses the file name when data is a File and fileName is not set', async () => {
    const file = new File(['content'], 'invoice.pdf', { type: 'application/pdf' })
    const { button } = renderTrigger({ data: file })
    await click(button())

    expect(createObjectURL).toHaveBeenCalledWith(file)
    expect(lastDownload).toBe('invoice.pdf')
  })

  it('uses the file name when an async data function resolves to a File', async () => {
    const file = new File(['content'], 'invoice.pdf', { type: 'application/pdf' })
    const { button } = renderTrigger({ data: async () => file })
    await click(button())

    await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(1))
    expect(lastDownload).toBe('invoice.pdf')
  })

  it('prefers fileName over the File name', async () => {
    const file = new File(['content'], 'invoice.pdf', { type: 'application/pdf' })
    const { button } = renderTrigger({ data: file, fileName: 'renamed.pdf' })
    await click(button())
    expect(lastDownload).toBe('renamed.pdf')
  })

  it('keeps the Blob type and passes the same Blob instance to createObjectURL', async () => {
    const blob = new Blob(['<svg />'], { type: 'image/svg+xml' })
    const { button } = renderTrigger({ data: blob, fileName: 'image.svg', mimeType: 'text/plain' })
    await click(button())

    const received = createObjectURL.mock.calls[0][0] as Blob
    expect(received).toBe(blob)
    expect(received.type).toBe('image/svg+xml')
  })

  it('appends the anchor to the document before clicking it and removes it after', async () => {
    let connectedOnClick: boolean | undefined
    clickSpy.mockImplementationOnce(function mockClick(this: HTMLAnchorElement) {
      connectedOnClick = this.isConnected
      lastDownload = this.download
    })

    const { button } = renderTrigger({ data: 'hello', fileName: 'greeting.txt' })
    await click(button())

    const anchor = clickSpy.mock.contexts[0] as HTMLAnchorElement
    expect(connectedOnClick).toBe(true)
    expect(anchor.isConnected).toBe(false)
    expect(anchor.href).toBe('blob:mock-url')
    expect(document.querySelector('a[download]')).toBeNull()
  })

  it('calls onError when the sync download fails', async () => {
    const onError = vi.fn()
    const onDownloadComplete = vi.fn()
    const error = new Error('createObjectURL failed')
    createObjectURL.mockImplementationOnce(() => {
      throw error
    })

    const { button } = renderTrigger({
      data: 'hello',
      fileName: 'greeting.txt',
      onError,
      onDownloadComplete,
    })
    await click(button())

    expect(onError).toHaveBeenCalledWith(error)
    expect(clickSpy).not.toHaveBeenCalled()
    expect(onDownloadComplete).not.toHaveBeenCalled()
  })

  it('does not route onDownloadComplete errors to onError (sync)', () => {
    const onError = vi.fn()
    const error = new Error('consumer error')
    const onDownloadComplete = vi.fn(() => {
      throw error
    })

    const { payload } = renderTrigger({ data: 'hello', onError, onDownloadComplete })

    expect(() => payload().download()).toThrow(error)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()
  })

  it('calls onDownloadComplete after a sync download', async () => {
    const onDownloadComplete = vi.fn()
    const { button } = renderTrigger({
      data: 'hello',
      fileName: 'greeting.txt',
      onDownloadComplete,
    })
    await click(button())
    expect(onDownloadComplete).toHaveBeenCalledTimes(1)
  })

  it('resolves async data and exposes the loading state', async () => {
    const onDownloadComplete = vi.fn()
    let resolveData: (value: string) => void = () => {}
    const producer = () =>
      new Promise<string>((resolve) => {
        resolveData = resolve
      })

    const { button } = renderTrigger({
      data: producer,
      fileName: 'report.csv',
      mimeType: 'text/csv',
      onDownloadComplete,
    })

    await click(button())
    await waitFor(() => expect(button().hasAttribute('data-loading')).toBe(true))

    resolveData('a,b,c')
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(onDownloadComplete).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(button().hasAttribute('data-loading')).toBe(false))
  })

  it('calls onError when an async producer rejects', async () => {
    const onError = vi.fn()
    const error = new Error('failed')

    const { button } = renderTrigger({
      data: () => Promise.reject(error),
      fileName: 'report.csv',
      onError,
    })
    await click(button())

    await waitFor(() => expect(onError).toHaveBeenCalledWith(error))
    expect(createObjectURL).not.toHaveBeenCalled()
    await waitFor(() => expect(button().hasAttribute('data-loading')).toBe(false))
  })

  it('does not route onDownloadComplete errors to onError (async)', async () => {
    const onError = vi.fn()
    const error = new Error('consumer error')
    const onDownloadComplete = vi.fn(() => {
      throw error
    })

    const { payload, button } = renderTrigger({
      data: async () => 'hello',
      onError,
      onDownloadComplete,
    })

    await expect(downloadAndCapturePromise(payload().download)).rejects.toBe(error)
    await nextTick()
    expect(onDownloadComplete).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()
    expect(button().hasAttribute('data-loading')).toBe(false)
  })

  it('resolves the download chain when onError handles an async failure', async () => {
    const onError = vi.fn()
    const error = new Error('failed')

    const { payload } = renderTrigger({ data: () => Promise.reject(error), onError })

    await expect(downloadAndCapturePromise(payload().download)).resolves.toBeUndefined()
    expect(onError).toHaveBeenCalledWith(error)
  })

  it('rethrows async data errors when onError is not set and resets loading', async () => {
    const error = new Error('failed')
    const { payload, button } = renderTrigger({ data: () => Promise.reject(error) })

    await expect(downloadAndCapturePromise(payload().download)).rejects.toBe(error)
    await nextTick()
    expect(createObjectURL).not.toHaveBeenCalled()
    expect(button().hasAttribute('data-loading')).toBe(false)
  })

  it('dispatches the download when a data function returns a value synchronously', async () => {
    const onDownloadComplete = vi.fn()
    const loadingStates: boolean[] = []

    const { button } = renderTrigger(
      { data: () => 'x', fileName: 'x.txt', onDownloadComplete },
      (payload) => loadingStates.push(payload.loading),
    )
    await click(button())

    await waitFor(() => expect(onDownloadComplete).toHaveBeenCalledTimes(1))
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(lastDownload).toBe('x.txt')
    await waitFor(() => expect(button().hasAttribute('data-loading')).toBe(false))
    expect(loadingStates).toContain(true)
  })

  it('ignores repeated triggers while an async download is in progress', async () => {
    let resolveData: (value: string) => void = () => {}
    const producer = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveData = resolve
        }),
    )

    const { payload } = renderTrigger({ data: producer, fileName: 'report.csv' })

    payload().download()
    await Promise.resolve()
    payload().download()
    await Promise.resolve()
    expect(producer).toHaveBeenCalledTimes(1)

    resolveData('done')
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1))
  })

  it('accepts listeners bound with @download-complete and @error', async () => {
    const onDownloadComplete = vi.fn()
    const { button } = renderTrigger({ data: 'hello', 'onDownload-complete': onDownloadComplete })
    await click(button())
    expect(onDownloadComplete).toHaveBeenCalledTimes(1)
  })
})
