import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { useFetch } from './use-fetch'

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

describe('@mantine-vue/hooks/use-fetch', () => {
  it('ignores the result of a replaced request and clears stale errors', async () => {
    const resolvers: Array<(value: any) => void> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise((resolve) => resolvers.push(resolve))),
    )
    const { result } = renderHook(() => useFetch<{ id: number }>('/data', { autoInvoke: false }))

    result.error.value = new Error('stale')
    result.refetch()
    result.refetch()

    resolvers[1]({ ok: true, json: () => Promise.resolve({ id: 2 }) })
    await flushPromises()
    resolvers[0]({ ok: true, json: () => Promise.resolve({ id: 1 }) })
    await flushPromises()

    expect(result.data.value).toEqual({ id: 2 })
    expect(result.error.value).toBe(null)
    expect(result.loading.value).toBe(false)
  })

  it('does not report an aborted request as an error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, { signal }: RequestInit) =>
          new Promise((_, reject) => {
            signal!.addEventListener('abort', () => reject(signal!.reason))
          }),
      ),
    )
    const { result } = renderHook(() => useFetch('/data', { autoInvoke: false }))

    result.refetch()
    result.abort()
    await flushPromises()

    expect(result.error.value).toBe(null)
    expect(result.loading.value).toBe(false)
  })

  describe('caller signal', () => {
    function mockFetch() {
      const signals: AbortSignal[] = []
      vi.stubGlobal(
        'fetch',
        vi.fn(
          (_url: string, init: RequestInit) =>
            new Promise((_resolve, reject) => {
              const signal = init.signal!
              signals.push(signal)
              if (signal.aborted) {
                reject(signal.reason)
              } else {
                signal.addEventListener('abort', () => reject(signal.reason), { once: true })
              }
            }),
        ),
      )
      return signals
    }

    it.each([true, false])('honors the caller signal (already aborted: %s)', async (preAborted) => {
      const caller = new AbortController()
      if (preAborted) caller.abort()

      const signals = mockFetch()
      const { result } = renderHook(() =>
        useFetch('/api', { autoInvoke: false, signal: caller.signal }),
      )
      const request = result.refetch()
      if (!preAborted) caller.abort()

      expect(signals[0].aborted).toBe(true)
      await request
      expect(result.loading.value).toBe(false)
      expect(result.data.value).toBe(null)
      expect(result.error.value).toBe(null)
    })

    it('keeps abort() working when a signal is passed', async () => {
      const signals = mockFetch()
      const caller = new AbortController()
      const { result } = renderHook(() =>
        useFetch('/api', { autoInvoke: false, signal: caller.signal }),
      )
      const request = result.refetch()
      result.abort()

      expect(signals[0].aborted).toBe(true)
      expect(caller.signal.aborted).toBe(false)
      await request
      expect(result.loading.value).toBe(false)
      expect(result.error.value).toBe(null)
    })
  })
})
