import { afterEach, expect, it, vi } from 'vitest'
import { createSSRApp, h, nextTick } from 'vue'
import { flushPromises as flush } from '@vue/test-utils'
import { renderToString } from 'vue/server-renderer'
import { MantineProvider } from '../../../core/src/core/MantineProvider'
import { Gantt } from '../components/Gantt'
import { createPlan } from './fixtures'

afterEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
})

const createApp = (props: Record<string, any>) =>
  createSSRApp({ setup: () => () => h(MantineProvider, () => h(Gantt as any, props)) })

it.each([
  ['a plain chart', {}],
  ['remembered state', { persistKey: 'plan' }],
  [
    'overlays and a panel',
    {
      defaultView: { features: { critical: true, slack: true }, panel: 'histogram' },
      markers: [{ id: 'visit', date: '2030-04-03', label: 'Visit' }],
    },
  ],
])('takes over the markup of the server: %s', async (_name, rest) => {
  const props = { defaultData: createPlan(), ...rest }
  const container = document.body.appendChild(document.createElement('div'))

  container.innerHTML = await renderToString(createApp(props))
  // State that only the browser knows must not change the first render.
  localStorage.setItem('plan', JSON.stringify({ search: 'walls', collapsedIds: ['design'] }))

  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const app = createApp(props)

  app.mount(container)
  await nextTick()
  await flush()

  // Vue reports the empty slot of every `<input>` of the core package, with or without a chart.
  const mismatches = warn.mock.calls.flatMap(([message, element]: unknown[]) =>
    /hydrat/i.test(String(message)) && !(element instanceof HTMLInputElement)
      ? [`${message} ${element instanceof Element ? element.outerHTML : element}`]
      : [],
  )

  expect(mismatches).toEqual([])
  expect(container.querySelector('[data-row="walls"]')).toBeTruthy()
  app.unmount()
  warn.mockRestore()
  error.mockRestore()
})
