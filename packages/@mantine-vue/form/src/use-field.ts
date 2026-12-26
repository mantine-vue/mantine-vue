import {
  computed,
  ref,
  shallowRef,
  type ComputedRef,
  type Ref,
  type WritableComputedRef,
} from 'vue'
import { getInputValue } from './get-input-value'
import type { FormMode, GetInputPropsOptions, UseFormReturnType } from './types'

export type UseFieldType = 'input' | 'checkbox' | 'radio'

/** Options of a field that is bound to a form */
export interface UseFieldInput<Values extends Record<string, any>> {
  form: UseFormReturnType<Values, any>
  path: keyof Values | string
}

/** Options of a standalone field, they are read at the time of use, define them as getters to keep them reactive */
export interface UseFieldOptions<
  T,
  FieldType extends UseFieldType = 'input',
  Mode extends FormMode = 'controlled',
> {
  /** Field mode, controlled by default */
  mode?: Mode
  /** Initial field value */
  initialValue: T
  /** Initial touched value */
  initialTouched?: boolean
  /** Initial field error message */
  initialError?: any
  /** Called with updated value when the field value changes */
  onValueChange?: (value: T) => void
  /** Determines whether the field should be validated when value changes, false by default */
  validateOnChange?: boolean
  /** Determines whether the field should be validated when it loses focus, false by default */
  validateOnBlur?: boolean
  /** Determines whether the field should clear error message when value changes, true by default */
  clearErrorOnChange?: boolean
  /** A function to validate field value, can be sync or async */
  validate?: (value: T) => any
  /** Field type, input by default */
  type?: FieldType
  /** Converts a rejected validation to the error message, returns the rejection reason by default */
  resolveValidationError?: (error: unknown) => any
}

export interface UseFieldReturnType<T> {
  /** Current field value, can be used with `v-model` */
  value: WritableComputedRef<T>
  /** Returns props to pass to the input element */
  getInputProps: (options?: GetInputPropsOptions) => Record<string, any>
  /** Returns current input value */
  getValue: () => T
  /** Sets input value to the given value */
  setValue: (value: T) => void
  /** Resets field value to initial state, sets touched state to false, sets error to null */
  reset: () => void
  /** Validates current input value when called */
  validate: () => Promise<any>
  /** Set to true when async validate function is called, stays true until the returned promise resolves */
  isValidating: Ref<boolean>
  /** Current error message */
  error: Ref<any>
  /** Sets error message */
  setError: (error: any) => void
  /** Returns true if the input has been focused at least once */
  isTouched: () => boolean
  /** Returns true if input value is different from the initial value */
  isDirty: () => boolean
  /** Resets touched state to false */
  resetTouched: () => void
  /** Key that should be added to the input when mode is uncontrolled */
  key: Ref<number>
}

/** Field that is bound to a form, `value` can be used with `v-model` */
export interface UseFormFieldReturnType {
  value: WritableComputedRef<any>
  error: ComputedRef<any>
  touched: ComputedRef<boolean>
  dirty: ComputedRef<boolean>
  /** `true` while async validation of the field is in progress */
  validating: ComputedRef<boolean>
  getInputProps: () => Record<string, any>
}

function useFormField<Values extends Record<string, any>>({
  form,
  path,
}: UseFieldInput<Values>): UseFormFieldReturnType {
  return {
    value: computed({
      get: () => form.getInputProps(path).value,
      set: (value) => form.setFieldValue(path, value),
    }),
    error: computed(() => form.errors.value[String(path)]),
    touched: computed(() => form.isTouched(path)),
    dirty: computed(() => form.isDirty(path)),
    validating: computed(() => form.isValidating(path)),
    getInputProps: () => form.getInputProps(path),
  }
}

function useStandaloneField<T>(
  options: UseFieldOptions<T, UseFieldType, FormMode>,
): UseFieldReturnType<T> {
  const currentValue = shallowRef(options.initialValue) as Ref<T>
  const error = shallowRef<any>(options.initialError || null)
  const touched = ref(options.initialTouched || false)
  const isValidating = ref(false)
  const key = ref(0)
  /** Only the latest validation can change `error` and `isValidating` */
  let validationId = 0

  const cancelValidation = () => {
    validationId += 1
    isValidating.value = false
  }

  const validate = async () => {
    validationId += 1
    const id = validationId
    const applyError = (message: any) => {
      if (id === validationId) {
        error.value = message
      }
      return message
    }

    try {
      const result = options.validate?.(currentValue.value)
      if (!(result instanceof Promise)) {
        return applyError(result)
      }

      if (id === validationId) {
        isValidating.value = true
      }

      let message: any
      try {
        message = await result
      } catch (reason) {
        message = options.resolveValidationError ? options.resolveValidationError(reason) : reason
      }
      return applyError(message)
    } finally {
      if (id === validationId) {
        isValidating.value = false
      }
    }
  }

  const updateValue = (value: T, updateKey: boolean) => {
    if (currentValue.value === value) {
      return
    }

    cancelValidation()
    currentValue.value = value
    options.onValueChange?.(value)

    if (options.clearErrorOnChange !== false) {
      error.value = null
    }

    if (updateKey) {
      key.value += 1
    }

    if (options.validateOnChange) {
      void validate()
    }
  }

  const setValue = (value: T) => updateValue(value, options.mode === 'uncontrolled')

  const getInputProps = ({
    withError = true,
    withFocus = true,
    value: radioValue,
  }: GetInputPropsOptions = {}) => {
    const { type = 'input' } = options
    const isControlled = options.mode !== 'uncontrolled'
    const onChange = (eventOrValue: any) =>
      updateValue(getInputValue(eventOrValue, type) as T, false)
    const payload: Record<string, any> = { onChange, onInput: onChange }

    if (withError) {
      payload.error = error.value
    }

    if (type === 'checkbox') {
      payload[isControlled ? 'checked' : 'defaultChecked'] = currentValue.value
    } else if (type === 'radio') {
      payload[isControlled ? 'checked' : 'defaultChecked'] = currentValue.value === radioValue
      payload.value = radioValue
    } else {
      payload[isControlled ? 'value' : 'defaultValue'] = currentValue.value
    }

    if (withFocus) {
      payload.onFocus = () => {
        touched.value = true
      }
      payload.onBlur = () => {
        if (options.validateOnBlur) {
          void validate()
        }
      }
    }

    return payload
  }

  return {
    value: computed({ get: () => currentValue.value, set: setValue }),
    key,
    getValue: () => currentValue.value,
    setValue,
    reset: () => {
      setValue(options.initialValue)
      cancelValidation()
      error.value = null
      touched.value = false
    },
    getInputProps,
    isValidating,
    validate,
    error,
    setError: (nextError) => {
      error.value = nextError
    },
    isTouched: () => touched.value,
    isDirty: () => currentValue.value !== options.initialValue,
    resetTouched: () => {
      touched.value = false
    },
  }
}

/** Binds a field to a form */
export function useField<Values extends Record<string, any>>(
  input: UseFieldInput<Values>,
): UseFormFieldReturnType
/** Manages state of a single input without a form */
export function useField<
  T,
  Mode extends FormMode = 'controlled',
  FieldType extends UseFieldType = 'input',
>(options: UseFieldOptions<T, FieldType, Mode>): UseFieldReturnType<T>
export function useField(input: any): any {
  return 'form' in input
    ? useFormField<Record<string, unknown>>(input)
    : useStandaloneField<unknown>(input)
}
