import { defineComponent, h, ref, type Component } from 'vue'
import { Modal } from '@mantine-vue/core'
import { createGanttMemoryAdapter, Gantt, type GanttProps } from '@mantine-vue/gantt'
import { createLargePlan, GANTT_DATA } from './gantt-data'

const params = new URLSearchParams(window.location.search)

const BASE: GanttProps = {
  project: { name: 'House', start: '2030-04-01', statusDate: '2030-04-10' },
  currency: 'EUR',
  initialDate: '2030-04-01',
}

/** `window.gantt` is the exposed API of the chart. */
const chart = (props: GanttProps) =>
  defineComponent({
    setup: () => () =>
      h(Gantt as Component, {
        ...BASE,
        ...props,
        ref: (instance: unknown) => {
          ;(window as any).gantt = instance
        },
      }),
  })

export const GANTT_SCENARIOS: Record<string, Component> = {
  gantt: chart({ defaultData: GANTT_DATA }),

  ganttOverlays: chart({
    defaultData: GANTT_DATA,
    defaultView: {
      features: { critical: true, slack: true, progressLine: true },
      panel: (params.get('panel') ?? 'histogram') as any,
    },
    markers: [{ id: 'visit', date: '2030-04-17', label: 'Visit', color: 'grape' }],
    timeRanges: [
      { id: 'holiday', start: '2030-04-19', end: '2030-04-22', label: 'Easter', color: 'orange' },
    ],
  }),

  /** Below a header, in a layer of its own that is also a containing block. */
  ganttNested: defineComponent({
    setup: () => () => [
      h('header', {
        style: 'position: fixed; inset: 0 0 auto; z-index: 100; height: 60px; background: #ddd',
      }),
      h(
        'div',
        {
          style:
            'position: relative; z-index: 1; height: 400px; margin: 80px 40px; transform: translateX(0); overflow: hidden',
        },
        h(Gantt as Component, { ...BASE, defaultData: GANTT_DATA, style: 'height: 300px' }),
      ),
    ],
  }),

  ganttInDialog: defineComponent({
    setup: () => () =>
      h(
        Modal,
        { opened: true, onClose: () => {}, size: 'xl', title: 'Plan' },
        {
          default: () =>
            h(Gantt as Component, { ...BASE, defaultData: GANTT_DATA, style: 'height: 400px' }),
        },
      ),
  }),

  ganttModal: chart({ defaultData: GANTT_DATA, editor: 'modal' }),

  ganttDates: chart({
    defaultData: {
      ...GANTT_DATA,
      calendars: [
        { id: 'site', name: 'Site', exceptions: [{ start: '2030-04-19', name: 'Good Friday' }] },
      ],
    },
    project: { ...BASE.project, calendarId: 'site' },
    locale: params.get('locale') ?? 'en',
    columns: [
      { id: 'name', width: 180 },
      {
        id: 'visit',
        header: 'Visit',
        type: 'date',
        withTime: true,
        field: 'data.visit',
        width: 160,
      },
    ],
  }),

  ganttReadOnly: chart({ defaultData: GANTT_DATA, readOnly: true }),

  ganttEmpty: chart({}),

  ganttRemote: defineComponent({
    setup() {
      const adapter = createGanttMemoryAdapter({
        data: GANTT_DATA,
        latency: 80,
        onPersist: () => {
          if (params.has('fail')) {
            throw new Error('Offline')
          }
        },
      })

      ;(window as any).adapter = adapter

      return () => h(Gantt as Component, { ...BASE, adapter })
    },
  }),

  /** `toggleChart()` mounts and unmounts a chart. */
  ganttToggle: defineComponent({
    setup() {
      const visible = ref(true)
      const data = createLargePlan(500)

      ;(window as any).toggleChart = () => {
        visible.value = !visible.value
      }

      return () =>
        visible.value ? h(Gantt as Component, { ...BASE, defaultData: data }) : h('p', 'No chart')
    },
  }),

  ganttLarge: chart({
    defaultData:
      params.get('scenario') === 'ganttLarge'
        ? createLargePlan(Number(params.get('count') ?? 10_000))
        : {},
    project: { name: 'Large', start: '2030-01-01' },
    initialDate: '2030-01-01',
  }),
}
