import { createVueDemo } from '@/demo'
import { usage } from './Stat.demo.usage'
import { stylesApi } from './Stat.demo.stylesApi'
import FormattingDemo from './Stat.demo.formatting.vue'
import formattingCode from './Stat.demo.formatting.vue?raw'
import DiffDemo from './Stat.demo.diff.vue'
import diffCode from './Stat.demo.diff.vue?raw'
import IconDemo from './Stat.demo.icon.vue'
import iconCode from './Stat.demo.icon.vue?raw'
import LoadingDemo from './Stat.demo.loading.vue'
import loadingCode from './Stat.demo.loading.vue?raw'
import AnimateDemo from './Stat.demo.animate.vue'
import animateCode from './Stat.demo.animate.vue?raw'
import CountdownDemo from './Stat.demo.countdown.vue'
import countdownCode from './Stat.demo.countdown.vue?raw'
import CompoundDemo from './Stat.demo.compound.vue'
import compoundCode from './Stat.demo.compound.vue?raw'
import StatRowDemo from './Stat.demo.statRow.vue'
import statRowCode from './Stat.demo.statRow.vue?raw'

export const StatDemos = {
  usage,
  stylesApi,
  formatting: createVueDemo(FormattingDemo, formattingCode, { centered: true }),
  diff: createVueDemo(DiffDemo, diffCode, { centered: true }),
  icon: createVueDemo(IconDemo, iconCode, { centered: true }),
  loading: createVueDemo(LoadingDemo, loadingCode, { centered: true }),
  animate: createVueDemo(AnimateDemo, animateCode, { centered: true }),
  countdown: createVueDemo(CountdownDemo, countdownCode, { centered: true }),
  compound: createVueDemo(CompoundDemo, compoundCode, { centered: true }),
  statRow: createVueDemo(StatRowDemo, statRowCode),
}
