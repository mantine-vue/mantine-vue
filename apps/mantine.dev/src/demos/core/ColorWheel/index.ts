import { createVueDemo } from '@/demo'
import { usage } from './ColorWheel.demo.usage'
import ControlledDemo from './ColorWheel.demo.controlled.vue'
import controlledCode from './ColorWheel.demo.controlled.vue?raw'
import RingColorsDemo from './ColorWheel.demo.ringColors.vue'
import ringColorsCode from './ColorWheel.demo.ringColors.vue?raw'
import OnChangeEndDemo from './ColorWheel.demo.onChangeEnd.vue'
import onChangeEndCode from './ColorWheel.demo.onChangeEnd.vue?raw'
import DisabledDemo from './ColorWheel.demo.disabled.vue'
import disabledCode from './ColorWheel.demo.disabled.vue?raw'

export const ColorWheelDemos = {
  usage,
  controlled: createVueDemo(ControlledDemo, controlledCode, { centered: true }),
  ringColors: createVueDemo(RingColorsDemo, ringColorsCode, { centered: true }),
  onChangeEnd: createVueDemo(OnChangeEndDemo, onChangeEndCode, { centered: true }),
  disabled: createVueDemo(DisabledDemo, disabledCode, { centered: true }),
}
