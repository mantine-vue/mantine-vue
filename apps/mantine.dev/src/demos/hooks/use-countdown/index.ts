import { createVueDemo } from '@/demo'
import UsageDemo from './use-countdown.demo.usage.vue'
import usageCode from './use-countdown.demo.usage.vue?raw'
import TargetDateDemo from './use-countdown.demo.targetDate.vue'
import targetDateCode from './use-countdown.demo.targetDate.vue?raw'
import ControlsDemo from './use-countdown.demo.controls.vue'
import controlsCode from './use-countdown.demo.controls.vue?raw'
import SubSecondDemo from './use-countdown.demo.subSecond.vue'
import subSecondCode from './use-countdown.demo.subSecond.vue?raw'

export const UseCountdownDemos = {
  usage: createVueDemo(UsageDemo, usageCode, { centered: true }),
  targetDate: createVueDemo(TargetDateDemo, targetDateCode, { centered: true }),
  controls: createVueDemo(ControlsDemo, controlsCode, { centered: true }),
  subSecond: createVueDemo(SubSecondDemo, subSecondCode, { centered: true }),
}
