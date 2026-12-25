import type { MantineDemo } from '@/demo'
import UsageDemo from './Gantt.demo.usage.vue'
import usageCode from './Gantt.demo.usage.vue?raw'

export const playground: MantineDemo = {
  type: 'configurator',
  component: UsageDemo,
  code: usageCode.replace(/<Gantt\b/, '<Gantt{{props}}'),
  maxWidth: '100%',
  controls: [
    { prop: 'color', type: 'color', initialValue: 'blue', libraryValue: 'blue' },
    { prop: 'radius', type: 'size', initialValue: 'sm', libraryValue: 'sm' },
    {
      prop: 'density',
      type: 'segmented',
      data: ['compact', 'normal', 'comfortable'],
      initialValue: 'normal',
      libraryValue: 'normal',
    },
    {
      prop: 'layout',
      type: 'segmented',
      data: ['auto', 'desktop', 'compact'],
      initialValue: 'auto',
      libraryValue: 'auto',
    },
    {
      prop: 'editor',
      type: 'segmented',
      data: ['drawer', 'modal', 'none'],
      initialValue: 'drawer',
      libraryValue: 'drawer',
    },
    { prop: 'draggable', type: 'boolean', initialValue: true, libraryValue: true },
    { prop: 'linkable', type: 'boolean', initialValue: true, libraryValue: true },
    { prop: 'inlineEditing', type: 'boolean', initialValue: true, libraryValue: true },
    { prop: 'readOnly', type: 'boolean', initialValue: false, libraryValue: false },
  ],
}
