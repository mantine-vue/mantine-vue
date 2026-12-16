import { describe, expect, it } from 'vitest'
import { effectScope, nextTick, shallowRef } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { MentionItem } from './Mentions.types'
import type { ResolvedMentionSource } from './resolve-sources'
import { useMentionsQuery } from './use-mentions-query'
import { makeTriggerRegex } from './utils/make-trigger-regex'
import { createTestConfig } from './utils/test-helpers'

function deferred() {
  let resolve!: (items: MentionItem[]) => void
  const promise = new Promise<MentionItem[]>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

/** Lets the watchers run and the pending promises settle. */
async function flush() {
  await nextTick()
  await flushPromises()
  await nextTick()
}

function createSource(data: ResolvedMentionSource['props']['data']): ResolvedMentionSource {
  return {
    sourceIndex: 0,
    props: { data },
    config: createTestConfig('@'),
    regex: makeTriggerRegex('@'),
  }
}

/** Runs the composable in an effect scope; its inputs are refs the test changes. */
function renderQueryHook(initial: { source: ResolvedMentionSource; query: string }) {
  const source = shallowRef(initial.source)
  const query = shallowRef(initial.query)
  const scope = effectScope()
  const result = scope.run(() =>
    useMentionsQuery({
      source: () => source.value,
      query: () => query.value,
      enabled: () => true,
      filter: () => undefined,
    }),
  )!

  return {
    result,
    rerender(next: Partial<{ source: ResolvedMentionSource; query: string }>) {
      if (next.source) source.value = next.source
      if (next.query !== undefined) query.value = next.query
    },
  }
}

const walter = { id: 'walter', display: 'Walter White' }
const jesse = { id: 'jesse', display: 'Jesse Pinkman' }

describe('@mantine-vue/core/Mentions/use-mentions-query', () => {
  it('does not keep the previous query items while a new query is pending', async () => {
    const requests: Record<string, ReturnType<typeof deferred>> = {}
    const source = createSource((query) => {
      requests[query] = deferred()
      return requests[query].promise
    })

    const { result, rerender } = renderQueryHook({ source, query: 'wa' })
    await flush()

    requests.wa.resolve([walter])
    await flush()
    expect(result.value).toEqual({ items: [walter], loading: false, error: null, generation: 1 })

    rerender({ query: 'j' })
    await flush()
    expect(result.value.items).toEqual([])
    expect(result.value.loading).toBe(true)

    requests.j.resolve([jesse])
    await flush()
    expect(result.value).toEqual({ items: [jesse], loading: false, error: null, generation: 2 })
  })

  it('ignores an earlier request that resolves after a newer one', async () => {
    const requests: Record<string, ReturnType<typeof deferred>> = {}
    const source = createSource((query) => {
      requests[query] = deferred()
      return requests[query].promise
    })

    const { result, rerender } = renderQueryHook({ source, query: 'wa' })
    await flush()

    rerender({ query: 'j' })
    await flush()

    requests.j.resolve([jesse])
    await flush()
    expect(result.value.items).toEqual([jesse])

    requests.wa.resolve([walter])
    await flush()
    expect(result.value).toEqual({ items: [jesse], loading: false, error: null, generation: 1 })
  })

  it('keeps the items of the same query while it is refetched and bumps the generation', async () => {
    const requests: ReturnType<typeof deferred>[] = []
    const data = () => {
      const request = deferred()
      requests.push(request)
      return request.promise
    }
    const base = createSource(data)
    const withMax = (maxSuggestions: number): ResolvedMentionSource => ({
      ...base,
      props: { ...base.props, maxSuggestions },
    })

    const { result, rerender } = renderQueryHook({ source: withMax(10), query: 'wa' })
    await flush()

    requests[0].resolve([walter])
    await flush()

    rerender({ source: withMax(5) })
    await flush()
    expect(result.value).toEqual({ items: [walter], loading: true, error: null, generation: 1 })

    requests[1].resolve([jesse])
    await flush()
    expect(result.value).toEqual({ items: [jesse], loading: false, error: null, generation: 2 })
  })

  it('does not call data again when its identity changes while the query is unchanged', async () => {
    const calls: string[] = []
    const makeData = () => async (query: string) => {
      calls.push(query)
      return [walter]
    }

    const { result, rerender } = renderQueryHook({ source: createSource(makeData()), query: 'wa' })
    await flush()
    expect(calls).toEqual(['wa'])
    expect(result.value.items).toEqual([walter])

    rerender({ source: createSource(makeData()) })
    await flush()
    expect(calls).toEqual(['wa'])
    expect(result.value).toEqual({ items: [walter], loading: false, error: null, generation: 1 })
  })

  it('uses the latest data function when the query changes', async () => {
    const calls: string[] = []
    const makeData = (tag: string) => async (query: string) => {
      calls.push(`${tag}:${query}`)
      return [walter]
    }

    const { rerender } = renderQueryHook({ source: createSource(makeData('a')), query: 'w' })
    await flush()

    rerender({ source: createSource(makeData('b')), query: 'wa' })
    await flush()
    expect(calls).toEqual(['a:w', 'b:wa'])
  })
})
