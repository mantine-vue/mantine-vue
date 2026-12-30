import { usage } from './Form.demo.usage'
import { validation } from './Form.demo.validation'
import { status } from './Form.demo.status'
import { transformValues } from './Form.demo.transformValues'
import { useFieldDemo } from './Form.demo.useField'
import { createVueDemo } from '@/demo'
import AsyncValidationDemo from './Form.demo.asyncValidation.vue'
import asyncValidationCode from './Form.demo.asyncValidation.vue?raw'
import AsyncValidationDebounceDemo from './Form.demo.asyncValidationDebounce.vue'
import asyncValidationDebounceCode from './Form.demo.asyncValidationDebounce.vue?raw'

export const FormDemos = {
  usage,
  validation,
  status,
  transformValues,
  useField: useFieldDemo,
  asyncValidation: createVueDemo(AsyncValidationDemo, asyncValidationCode),
  asyncValidationDebounce: createVueDemo(AsyncValidationDebounceDemo, asyncValidationDebounceCode),
}
