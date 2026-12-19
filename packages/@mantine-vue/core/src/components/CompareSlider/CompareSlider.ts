import { factory } from '../../core'
import CompareSliderComponent from './CompareSlider.vue'
import type { CompareSliderFactory } from './CompareSlider.types'
import classes from './CompareSlider.module.css'

export const CompareSlider = factory<CompareSliderFactory>(CompareSliderComponent, {
  classes,
})

export type {
  CompareSliderCssVariables,
  CompareSliderEmits,
  CompareSliderFactory,
  CompareSliderOwnProps,
  CompareSliderProps,
  CompareSliderSlots,
  CompareSliderStylesNames,
} from './CompareSlider.types'
