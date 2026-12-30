import { usage } from './use-splitter.demo.usage'
import { vertical } from './use-splitter.demo.vertical'
import { collapsible } from './use-splitter.demo.collapsible'
import { multiple } from './use-splitter.demo.multiple'
import { controlled } from './use-splitter.demo.controlled'
import { createVueDemo } from '@/demo'
import CssUnitsDemo from './use-splitter.demo.cssUnits.vue'
import cssUnitsCode from './use-splitter.demo.cssUnits.vue?raw'

export const UseSplitterDemos = {
  usage,
  vertical,
  collapsible,
  multiple,
  controlled,
  cssUnits: createVueDemo(CssUnitsDemo, cssUnitsCode),
}
