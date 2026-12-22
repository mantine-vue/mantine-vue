import type { MantineDemo } from '@/demo'
import UsageDemo from './Kanban.demo.usage.vue'
import usageCode from './Kanban.demo.usage.vue?raw'

export const playground: MantineDemo = {
  type: 'configurator',
  component: UsageDemo,
  code: usageCode.replace(/<Kanban\b/, '<Kanban{{props}}'),
  maxWidth: '100%',
  controls: [
    { prop: 'color', type: 'color', initialValue: 'blue', libraryValue: 'blue' },
    { prop: 'radius', type: 'size', initialValue: 'md', libraryValue: 'md' },
    {
      prop: 'density',
      type: 'segmented',
      data: ['compact', 'normal', 'comfortable'],
      initialValue: 'normal',
      libraryValue: 'normal',
    },
    {
      prop: 'dropIndicator',
      type: 'segmented',
      data: ['placeholder', 'line'],
      initialValue: 'placeholder',
      libraryValue: 'placeholder',
    },
    {
      prop: 'collisionDetection',
      type: 'select',
      data: ['pointer', 'center', 'overlap'],
      initialValue: 'pointer',
      libraryValue: 'pointer',
    },
    {
      prop: 'scroll',
      type: 'segmented',
      data: ['column', 'board'],
      initialValue: 'column',
      libraryValue: 'column',
    },
    { prop: 'withDragHandle', type: 'boolean', initialValue: false, libraryValue: false },
    { prop: 'fluidColumns', type: 'boolean', initialValue: false, libraryValue: false },
    { prop: 'readOnly', type: 'boolean', initialValue: false, libraryValue: false },
  ],
}
