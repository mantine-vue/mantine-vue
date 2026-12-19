import { createVueDemo } from '@/demo'
import { usage } from './NumberInput.demo.usage'
import KeyboardSteppingDemo from './NumberInput.demo.keyboardStepping.vue'
import keyboardSteppingCode from './NumberInput.demo.keyboardStepping.vue?raw'
import { loading } from './NumberInput.demo.loading'
import { bigInt } from './NumberInput.demo.bigInt'
import { minMax } from './NumberInput.demo.minMax'
import { strictClamp } from './NumberInput.demo.strictClamp'
import { prefixSuffix } from './NumberInput.demo.prefixSuffix'
import { allowNegative } from './NumberInput.demo.allowNegative'
import { allowDecimal } from './NumberInput.demo.allowDecimal'
import { decimalScale } from './NumberInput.demo.decimalScale'
import { fixedDecimalScale } from './NumberInput.demo.fixedDecimalScale'
import { decimalSeparator } from './NumberInput.demo.decimalSeparator'
import { thousandsSeparator } from './NumberInput.demo.thousandsSeparator'
import { trimLeadingZeroes } from './NumberInput.demo.trimLeadingZeroes'
import { sections } from './NumberInput.demo.sections'
import { rightSection } from './NumberInput.demo.rightSection'
import { hold } from './NumberInput.demo.hold'
import { handlers } from './NumberInput.demo.handlers'
import { error } from './NumberInput.demo.error'
import { disabled } from './NumberInput.demo.disabled'
import { stylesApi } from './NumberInput.demo.stylesApi'

export const NumberInputDemos = {
  usage,
  loading,
  bigInt,
  minMax,
  strictClamp,
  prefixSuffix,
  allowNegative,
  allowDecimal,
  decimalScale,
  fixedDecimalScale,
  decimalSeparator,
  thousandsSeparator,
  trimLeadingZeroes,
  sections,
  rightSection,
  hold,
  handlers,
  error,
  disabled,
  stylesApi,
  keyboardStepping: createVueDemo(KeyboardSteppingDemo, keyboardSteppingCode, {
    centered: true,
    maxWidth: 360,
  }),
}
