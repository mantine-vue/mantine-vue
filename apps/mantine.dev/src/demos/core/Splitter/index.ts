import { usage } from './Splitter.demo.usage'
import { vertical } from './Splitter.demo.vertical'
import { collapsible } from './Splitter.demo.collapsible'
import { controlled } from './Splitter.demo.controlled'
import { multiple } from './Splitter.demo.multiple'
import { nested } from './Splitter.demo.nested'
import { redistribute } from './Splitter.demo.redistribute'
import { lineSize } from './Splitter.demo.lineSize'
import { withHandle } from './Splitter.demo.withHandle'
import { createVueDemo } from '@/demo'
import CssUnitsDemo from './Splitter.demo.cssUnits.vue'
import cssUnitsCode from './Splitter.demo.cssUnits.vue?raw'
import HandlePropsDemo from './Splitter.demo.handleProps.vue'
import handlePropsCode from './Splitter.demo.handleProps.vue?raw'

export const SplitterDemos = {
  usage,
  vertical,
  collapsible,
  controlled,
  multiple,
  nested,
  redistribute,
  lineSize,
  withHandle,
  cssUnits: createVueDemo(CssUnitsDemo, cssUnitsCode),
  handleProps: createVueDemo(HandlePropsDemo, handlePropsCode),
}
