import { createVueDemo } from '@/demo'
import UsageDemo from './CompareSlider.demo.usage.vue'
import usageCode from './CompareSlider.demo.usage.vue?raw'
import ContentDemo from './CompareSlider.demo.content.vue'
import contentCode from './CompareSlider.demo.content.vue?raw'
import VerticalDemo from './CompareSlider.demo.vertical.vue'
import verticalCode from './CompareSlider.demo.vertical.vue?raw'
import ControlledDemo from './CompareSlider.demo.controlled.vue'
import controlledCode from './CompareSlider.demo.controlled.vue?raw'
import HoverDemo from './CompareSlider.demo.hover.vue'
import hoverCode from './CompareSlider.demo.hover.vue?raw'
import CustomHandleDemo from './CompareSlider.demo.customHandle.vue'
import customHandleCode from './CompareSlider.demo.customHandle.vue?raw'
import DisabledDemo from './CompareSlider.demo.disabled.vue'
import disabledCode from './CompareSlider.demo.disabled.vue?raw'

export const CompareSliderDemos = {
  usage: createVueDemo(UsageDemo, usageCode, { centered: true }),
  content: createVueDemo(ContentDemo, contentCode, { centered: true }),
  vertical: createVueDemo(VerticalDemo, verticalCode, { centered: true }),
  controlled: createVueDemo(ControlledDemo, controlledCode, { centered: true }),
  hover: createVueDemo(HoverDemo, hoverCode, { centered: true }),
  customHandle: createVueDemo(CustomHandleDemo, customHandleCode, { centered: true }),
  disabled: createVueDemo(DisabledDemo, disabledCode, { centered: true }),
}
