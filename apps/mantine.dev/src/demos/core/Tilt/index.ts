import { createVueDemo } from '@/demo'
import { configurator } from './Tilt.demo.configurator'
import UsageDemo from './Tilt.demo.usage.vue'
import usageCode from './Tilt.demo.usage.vue?raw'
import LayersDemo from './Tilt.demo.layers.vue'
import layersCode from './Tilt.demo.layers.vue?raw'
import GlareDemo from './Tilt.demo.glare.vue'
import glareCode from './Tilt.demo.glare.vue?raw'
import TrackWindowDemo from './Tilt.demo.trackWindow.vue'
import trackWindowCode from './Tilt.demo.trackWindow.vue?raw'

export const TiltDemos = {
  usage: createVueDemo(UsageDemo, usageCode, { centered: true }),
  configurator,
  layers: createVueDemo(LayersDemo, layersCode, { centered: true }),
  glare: createVueDemo(GlareDemo, glareCode, { centered: true }),
  trackWindow: createVueDemo(TrackWindowDemo, trackWindowCode, { centered: true }),
}
