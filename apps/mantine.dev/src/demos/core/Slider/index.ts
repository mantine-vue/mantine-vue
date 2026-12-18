import { createVueDemo } from '@/demo'
import { configurator } from './Slider.demo.configurator'
import LargeStepDemo from './Slider.demo.largeStep.vue'
import largeStepCode from './Slider.demo.largeStep.vue?raw'
import { disabled } from './Slider.demo.disabled'
import { changeEnd } from './Slider.demo.changeEnd'
import { label } from './Slider.demo.label'
import { step } from './Slider.demo.step'
import { domain } from './Slider.demo.domain'
import { decimal } from './Slider.demo.decimal'
import { marks } from './Slider.demo.marks'
import { restrictToMarks } from './Slider.demo.restrictToMarks'
import { thumbSize } from './Slider.demo.thumbSize'
import { thumbChildren } from './Slider.demo.thumbChildren'
import { scale } from './Slider.demo.scale'
import { startPoint } from './Slider.demo.startPoint'
import { inverted } from './Slider.demo.inverted'
import { stylesApi } from './Slider.demo.stylesApi'
import { customize } from './Slider.demo.customize'
import { vertical } from './Slider.demo.vertical'
import { hiddenMarks } from './Slider.demo.hiddenMarks'
import { customSlider } from './Slider.demo.customSlider'

export const SliderDemos = {
  configurator,
  disabled,
  changeEnd,
  label,
  step,
  domain,
  decimal,
  marks,
  restrictToMarks,
  thumbSize,
  thumbChildren,
  scale,
  startPoint,
  inverted,
  stylesApi,
  customize,
  vertical,
  hiddenMarks,
  customSlider,
  largeStep: createVueDemo(LargeStepDemo, largeStepCode, { centered: true, maxWidth: 400 }),
}
