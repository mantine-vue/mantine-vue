import { afterEach } from 'vitest'
import { markRaw, nextTick, shallowRef, type VNodeChild } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import {
  MantineProvider,
  type MantineProviderProps,
  type MantineThemeOverride,
} from '../core/MantineProvider'

/** A VNode, or a function returning one so each render creates fresh VNodes. */
export type Renderable = VNodeChild | (() => VNodeChild)

export interface RenderResult {
  /** Element the component tree is mounted into. */
  container: HTMLElement
  wrapper: VueWrapper<any>
  /** Replaces the rendered tree and waits for Vue to patch the DOM. */
  rerender: (ui: Renderable) => Promise<void>
  unmount: () => void
}

const mounted = new Set<VueWrapper<any>>()

afterEach(() => {
  mounted.forEach((wrapper) => wrapper.unmount())
  mounted.clear()
  document.body.innerHTML = ''
})

function resolve(ui: Renderable) {
  return typeof ui === 'function' ? (ui as () => VNodeChild)() : ui
}

/**
 * Mounts `ui` inside `MantineProvider` (with `env="test"`, which disables transitions)
 * attached to `document.body`. Mounted trees are unmounted after each test.
 */
export function render(
  ui: Renderable,
  themeOverride?: MantineThemeOverride,
  providerProps?: Omit<MantineProviderProps, 'theme'>,
): RenderResult {
  const current = shallowRef<Renderable>(ui)
  const host = document.createElement('div')
  document.body.appendChild(host)

  // Keep the provider instance and its theme stable when only the test slot changes.
  const theme = themeOverride && markRaw(themeOverride)
  const wrapper = mount(MantineProvider, {
    props: { theme, env: 'test', ...providerProps },
    slots: { default: () => resolve(current.value) },
    attachTo: host,
  })

  mounted.add(wrapper)
  // Vue Test Utils mounts into its own element appended to `attachTo`.
  const container = (host.firstElementChild as HTMLElement | null) ?? host

  return {
    container,
    wrapper,
    rerender: async (next) => {
      current.value = next
      await nextTick()
    },
    unmount: () => {
      mounted.delete(wrapper)
      wrapper.unmount()
    },
  }
}

/** Renders and flushes pending updates (mounted hooks, post-flush watchers). */
export async function renderAsync(
  ui: Renderable,
  themeOverride?: MantineThemeOverride,
  providerProps?: Omit<MantineProviderProps, 'theme'>,
) {
  const result = render(ui, themeOverride, providerProps)
  await flush()
  return result
}

/** Waits for Vue updates and microtasks queued by them. */
export async function flush() {
  await nextTick()
  await Promise.resolve()
  await nextTick()
}

export const wait = (ms: number) =>
  new Promise((resolvePromise) => {
    setTimeout(resolvePromise, ms)
  })
