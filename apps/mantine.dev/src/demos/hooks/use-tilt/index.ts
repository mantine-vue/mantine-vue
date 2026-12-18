import { createVueDemo } from '@/demo'
import UsageDemo from './use-tilt.demo.usage.vue'
import usageCode from './use-tilt.demo.usage.vue?raw'
import CardDemo from './use-tilt.demo.card.vue'
import cardCode from './use-tilt.demo.card.vue?raw'
import PageDemo from './use-tilt.demo.page.vue'
import pageCode from './use-tilt.demo.page.vue?raw'
import AdjustDemo from './use-tilt.demo.adjust.vue'
import adjustCode from './use-tilt.demo.adjust.vue?raw'

export const UseTiltDemos = {
  usage: createVueDemo(UsageDemo, usageCode, { centered: true }),
  card: createVueDemo(CardDemo, cardCode, { centered: true }),
  page: createVueDemo(PageDemo, pageCode, { centered: true }),
  adjust: createVueDemo(AdjustDemo, adjustCode, { centered: true }),
}
