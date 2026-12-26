import { createVueDemo } from '@/demo'
import UsageDemo from './Field.demo.usage.vue'
import usageCode from './Field.demo.usage.vue?raw'
import ValidateOnBlurDemo from './Field.demo.validateOnBlur.vue'
import validateOnBlurCode from './Field.demo.validateOnBlur.vue?raw'
import ValidateOnChangeDemo from './Field.demo.validateOnChange.vue'
import validateOnChangeCode from './Field.demo.validateOnChange.vue?raw'
import AsyncValidationDemo from './Field.demo.asyncValidation.vue'
import asyncValidationCode from './Field.demo.asyncValidation.vue?raw'
import AsyncValidationOnBlurDemo from './Field.demo.asyncValidationOnBlur.vue'
import asyncValidationOnBlurCode from './Field.demo.asyncValidationOnBlur.vue?raw'
import ClearErrorOnChangeDemo from './Field.demo.clearErrorOnChange.vue'
import clearErrorOnChangeCode from './Field.demo.clearErrorOnChange.vue?raw'
import StatusDemo from './Field.demo.status.vue'
import statusCode from './Field.demo.status.vue?raw'
import UncontrolledDemo from './Field.demo.uncontrolled.vue'
import uncontrolledCode from './Field.demo.uncontrolled.vue?raw'

export const FieldDemos = {
  usage: createVueDemo(UsageDemo, usageCode),
  validateOnBlur: createVueDemo(ValidateOnBlurDemo, validateOnBlurCode),
  validateOnChange: createVueDemo(ValidateOnChangeDemo, validateOnChangeCode),
  asyncValidation: createVueDemo(AsyncValidationDemo, asyncValidationCode),
  asyncValidationOnBlur: createVueDemo(AsyncValidationOnBlurDemo, asyncValidationOnBlurCode),
  clearErrorOnChange: createVueDemo(ClearErrorOnChangeDemo, clearErrorOnChangeCode),
  status: createVueDemo(StatusDemo, statusCode),
  uncontrolled: createVueDemo(UncontrolledDemo, uncontrolledCode),
}
