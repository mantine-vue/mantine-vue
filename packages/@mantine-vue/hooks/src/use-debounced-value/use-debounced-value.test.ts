import { mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDebouncedValue } from './use-debounced-value'

function renderDebouncedValue<T>(initialValue: T, wait: number, options?: { leading?: boolean }) {
  const source = ref(initialValue)
  let result!: ReturnType<typeof useDebouncedValue<T>>
  const wrapper = mount(
    defineComponent({
      setup() {
        result = useDebouncedValue(source, wait, options)
        return () => null
      },
    }),
  )

  return { source, result, unmount: () => wrapper.unmount() }
}

describe('@mantine-vue/hooks/use-debounced-value', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns initial value immediately', () => {
    const { result } = renderDebouncedValue('initial', 200)
    expect(result[0].value).toBe('initial')
  })

  it('debounces value updates by wait milliseconds', async () => {
    const { source, result } = renderDebouncedValue('a', 200)

    source.value = 'b'
    await nextTick()
    expect(result[0].value).toBe('a')
    vi.advanceTimersByTime(200)
    expect(result[0].value).toBe('b')
  })

  it('only applies the last value when updated rapidly', async () => {
    const { source, result } = renderDebouncedValue('a', 200)

    source.value = 'b'
    await nextTick()
    source.value = 'c'
    await nextTick()
    source.value = 'd'
    await nextTick()
    expect(result[0].value).toBe('a')
    vi.advanceTimersByTime(200)
    expect(result[0].value).toBe('d')
  })

  it('cancel prevents the pending update', async () => {
    const { source, result } = renderDebouncedValue('a', 200)

    source.value = 'b'
    await nextTick()
    result[1]()
    vi.advanceTimersByTime(200)
    expect(result[0].value).toBe('a')
  })

  it('supports leading updates', async () => {
    const { source, result } = renderDebouncedValue('a', 200, { leading: true })

    source.value = 'b'
    await nextTick()
    expect(result[0].value).toBe('b')
    source.value = 'c'
    await nextTick()
    expect(result[0].value).toBe('b')
    vi.advanceTimersByTime(200)
    expect(result[0].value).toBe('c')
  })

  it('emits only the leading and final values in a burst', async () => {
    const { source, result } = renderDebouncedValue('', 500, { leading: true })
    const emitted = ['']

    for (const next of ['a', 'ab', 'abc']) {
      source.value = next
      await nextTick()
      if (emitted.at(-1) !== result[0].value) emitted.push(result[0].value)
      vi.advanceTimersByTime(100)
    }

    vi.advanceTimersByTime(500)
    if (emitted.at(-1) !== result[0].value) emitted.push(result[0].value)

    expect(result[0].value).toBe('abc')
    expect(emitted).toStrictEqual(['', 'a', 'abc'])
  })

  it('debounces function values without calling them', async () => {
    const initial = vi.fn()
    const next = vi.fn()
    const flushed = vi.fn()
    const { source, result } = renderDebouncedValue<() => void>(initial, 200)

    expect(result[0].value).toBe(initial)
    source.value = next
    await nextTick()
    vi.advanceTimersByTime(200)
    expect(result[0].value).toBe(next)

    source.value = flushed
    await nextTick()
    result[2].flush()
    expect(result[0].value).toBe(flushed)
    expect(initial).not.toHaveBeenCalled()
    expect(next).not.toHaveBeenCalled()
    expect(flushed).not.toHaveBeenCalled()
  })
})
