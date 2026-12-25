// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { MantineProvider } from '../../../core/src/core/MantineProvider'
import { Gantt } from '../components/Gantt'
import { createPlan, createTask } from './fixtures'

const render = (props: Record<string, any>) =>
  renderToString(
    createSSRApp({ setup: () => () => h(MantineProvider, () => h(Gantt as any, props)) }),
  )

describe('server rendering', () => {
  it('contains the tasks and their bars', async () => {
    const html = await render({ defaultData: createPlan(), persistKey: 'plan' })

    expect(html).toContain('Foundation')
    expect(html).toContain('data-bar="survey"')
    expect(html).toContain('Apr 1, 2030')
  })

  it('can start on the full screen', async () => {
    expect(await render({ defaultData: createPlan(), fullscreen: true })).toContain(
      'data-fullscreen="true"',
    )
  })

  it('keeps large plans small', async () => {
    const html = await render({
      defaultData: {
        tasks: Array.from({ length: 2000 }, (_, index) => createTask(`t${index}`)),
      },
    })

    expect(html.match(/data-row=/g)!.length).toBeLessThan(60)
  })
})
