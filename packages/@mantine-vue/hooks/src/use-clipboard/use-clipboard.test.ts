import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { useClipboard } from './use-clipboard'

function renderHook<T>(hook: () => T) {
  let result!: T
  mount(
    defineComponent({
      setup() {
        result = hook()
        return () => null
      },
    }),
  )
  return { result }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('@mantine-vue/hooks/use-clipboard', () => {
  it('resets copied when a later copy fails', async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('x'))
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const { result } = renderHook(() => useClipboard())

    await result.copy('a')
    expect(result.copied.value).toBe(true)

    await result.copy('b')
    expect(result.copied.value).toBe(false)
    expect(result.error.value).toBeInstanceOf(Error)
  })

  it('keeps the reset state when a pending write completes', async () => {
    let finish!: () => void
    const writeText = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const { result } = renderHook(() => useClipboard())

    const pending = result.copy('draft')
    result.reset()
    finish()
    await pending

    expect(result.copied.value).toBe(false)
    expect(result.error.value).toBeNull()
  })

  it('keeps the latest copy result when an older write rejects', async () => {
    let fail!: (error: Error) => void
    const writeText = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<void>((_, reject) => {
            fail = reject
          }),
      )
      .mockResolvedValueOnce(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const { result } = renderHook(() => useClipboard())

    const first = result.copy('first')
    await result.copy('second')
    fail(new Error('first write failed'))
    await first

    expect(result.copied.value).toBe(true)
    expect(result.error.value).toBeNull()
  })
})
