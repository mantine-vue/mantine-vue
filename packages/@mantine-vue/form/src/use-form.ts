import { computed, ref, type Ref } from 'vue'
import { areFormValuesEqual } from './are-form-values-equal'
import { clone } from './clone'
import { getInputValue } from './get-input-value'
import {
  getDataPath,
  getPath,
  insertPath,
  removePath,
  reorderPath,
  replacePath,
  setPath,
} from './paths'
import { shouldValidate } from './should-validate'
import { useFormValidating, type ReindexListState } from './use-form-validating'
import { defaultResolveValidationError, validateFieldValue, validateValues } from './validators'
import type {
  FormErrors,
  FormFieldValidationResult,
  FormRulesRecord,
  FormStatus,
  FormValidationResult,
  HasAsyncRules,
  UseFormInput,
  UseFormReturnType,
} from './types'

type ValidationResult = FormValidationResult | Promise<FormValidationResult>

interface FormValidation {
  result?: ValidationResult
  /** Resolves a pending validation with the result of the validation that replaced it */
  supersede?: (result: ValidationResult) => void
}

function getSpliceIndex(index: number, length: number) {
  const start = Math.trunc(index) || 0
  return start < 0 ? Math.max(length + start, 0) : Math.min(start, length)
}

function getStatus(status: FormStatus, path?: unknown) {
  const paths = Object.keys(status)

  if (typeof path === 'string') {
    const nestedPaths = paths.filter((statusPath) => statusPath.startsWith(`${path}.`))
    return status[path] || nestedPaths.some((statusPath) => status[statusPath]) || false
  }

  return paths.some((statusPath) => status[statusPath])
}

/**
 * Recalculates the dirty state of `path` against the initial values: nested entries are
 * dropped and parent entries are recalculated, so restoring a value clears its dirty state.
 */
function getUpdatedDirty(
  current: FormStatus,
  path: PropertyKey,
  values: unknown,
  snapshot: unknown,
  clear = false,
): FormStatus {
  const key = String(path)
  const isDirty = (field: string) =>
    !areFormValuesEqual(getPath(field, values as any), getPath(field, snapshot as any))
  const result = { ...current }

  for (const field of Object.keys(current)) {
    if (field.startsWith(`${key}.`)) {
      delete result[field]
    } else if (key.startsWith(`${field}.`)) {
      result[field] = isDirty(field)
    }
  }

  if (clear) {
    delete result[key]
  } else {
    result[key] = isDirty(key)
  }

  return result
}

function changeErrorIndices<T extends Record<string, any>>(
  path: PropertyKey,
  index: number | undefined,
  errors: T,
  change: 1 | -1,
): T {
  if (typeof path !== 'string' || index === undefined) {
    return errors
  }

  const pathRegex = new RegExp(`^${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.(\\d+)(.*)$`)

  return Object.keys(errors).reduce<Record<string, any>>((acc, key) => {
    const match = key.match(pathRegex)
    if (!match) {
      acc[key] = errors[key]
      return acc
    }

    const itemIndex = Number(match[1])
    if (change === -1 && itemIndex === index) {
      return acc
    }

    const nextIndex = itemIndex >= index ? itemIndex + change : itemIndex
    acc[`${path}.${nextIndex}${match[2]}`] = errors[key]
    return acc
  }, {}) as T
}

function reorderErrors<T extends Record<string, any>>(
  path: PropertyKey,
  payload: { from: number; to: number },
  errors: T,
): T {
  if (typeof path !== 'string') {
    return errors
  }

  const pathRegex = new RegExp(`^${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.(\\d+)(.*)$`)

  return Object.keys(errors).reduce<Record<string, any>>((acc, key) => {
    const match = key.match(pathRegex)
    if (!match) {
      acc[key] = errors[key]
      return acc
    }

    const itemIndex = Number(match[1])
    let nextIndex = itemIndex

    if (itemIndex === payload.from) {
      nextIndex = payload.to
    } else if (payload.from < payload.to && itemIndex > payload.from && itemIndex <= payload.to) {
      nextIndex = itemIndex - 1
    } else if (payload.from > payload.to && itemIndex >= payload.to && itemIndex < payload.from) {
      nextIndex = itemIndex + 1
    }

    acc[`${path}.${nextIndex}${match[2]}`] = errors[key]
    return acc
  }, {}) as T
}

function createForm<
  Values extends Record<string, any> = Record<string, any>,
  TransformedValues = Values,
>({
  name,
  mode = 'controlled',
  initialValues,
  initialErrors = {},
  initialDirty = {},
  initialTouched = {},
  clearInputErrorOnChange = true,
  validateInputOnChange = false,
  validateInputOnBlur = false,
  validate: rules,
  transformValues = ((values: Values) => values) as any,
  onValuesChange,
  enhanceGetInputProps,
  onSubmitPreventDefault = 'always',
  touchTrigger = 'change',
  cascadeUpdates = false,
  validateDebounce = 0,
  resolveValidationError = defaultResolveValidationError,
}: UseFormInput<Values, TransformedValues> = {}): UseFormReturnType<Values, TransformedValues> {
  const initialSnapshot = ref(clone(initialValues ?? {})) as Ref<Values>
  const values = ref(clone(initialSnapshot.value)) as Ref<Values>
  const errors = ref({ ...initialErrors }) as Ref<FormErrors>
  const touched = ref({ ...initialTouched }) as Ref<FormStatus>
  const dirty = ref({ ...initialDirty }) as Ref<FormStatus>
  const initialized = ref(false)
  const submitting = ref(false)
  const formKey = ref(0)
  const fieldKeys = ref<Record<string, number>>({})
  /** Dirty fields that were set explicitly, they are not recalculated with the snapshot */
  const dirtyOverrides = new Set(Object.keys(initialDirty))
  const submissions = new Set<symbol>()
  const validating = useFormValidating()
  let activeValidation: FormValidation | null = null
  const watchers = new Map<string, Set<(input: any) => void>>()

  const notifyWatchers = (previous: Values, updated = values.value, changedPath?: PropertyKey) => {
    watchers.forEach((subscribers, path) => {
      if (changedPath && !cascadeUpdates && path !== String(changedPath)) {
        return
      }

      if (
        changedPath &&
        cascadeUpdates &&
        path !== String(changedPath) &&
        !path.startsWith(`${String(changedPath)}.`) &&
        !String(changedPath).startsWith(`${path}.`)
      ) {
        return
      }

      const previousValue = getPath(path, previous)
      const value = getPath(path, updated)

      if (previousValue !== value) {
        subscribers.forEach((subscriber) =>
          subscriber({
            previousValue,
            value,
            touched: api.isTouched(path),
            dirty: api.isDirty(path),
          }),
        )
      }
    })
  }

  const updateFieldDirty = (path: PropertyKey, updated: Values, clear = false) => {
    const key = String(path)
    dirtyOverrides.forEach((field) => {
      if (key === field || key.startsWith(`${field}.`) || field.startsWith(`${key}.`)) {
        dirtyOverrides.delete(field)
      }
    })
    dirty.value = getUpdatedDirty(dirty.value, path, updated, initialSnapshot.value, clear)
  }

  const setDirty = (nextDirty: FormStatus | ((current: FormStatus) => FormStatus)) => {
    const current = { ...dirty.value }
    const next = typeof nextDirty === 'function' ? nextDirty(dirty.value) : nextDirty

    Object.keys(next).forEach((key) => {
      if (typeof nextDirty !== 'function' || next[key] !== current[key]) {
        dirtyOverrides.add(key)
      }
    })
    dirtyOverrides.forEach((key) => {
      if (!(key in next)) {
        dirtyOverrides.delete(key)
      }
    })
    dirty.value = next
  }

  /** Recalculates dirty fields after the snapshot was changed */
  const refreshDirty = () => {
    const next = { ...dirty.value }
    const current = values.value
    const snapshot = initialSnapshot.value

    Object.keys(next).forEach((key) => {
      if (!dirtyOverrides.has(key)) {
        next[key] = !areFormValuesEqual(getPath(key, current), getPath(key, snapshot))
      }
    })

    new Set([...Object.keys(current), ...Object.keys(snapshot)]).forEach((key) => {
      if (
        !(key in next) &&
        !areFormValuesEqual(current[key], snapshot[key]) &&
        ![...dirtyOverrides].some((field) => field.startsWith(`${key}.`))
      ) {
        next[key] = true
      }
    })

    dirty.value = next
  }

  const handleValuesChange = (previous: Values, changedPath?: PropertyKey) => {
    onValuesChange?.(values.value, previous)
    notifyWatchers(previous, values.value, changedPath)
  }

  const setValues = (nextValues: Partial<Values> | ((values: Values) => Partial<Values>)) => {
    const previous = clone(values.value)
    const patch = typeof nextValues === 'function' ? nextValues(values.value) : nextValues
    const resolvedValues = { ...values.value, ...(patch as any) }

    Object.keys(patch).forEach((key) => {
      updateFieldDirty(key, resolvedValues)
    })

    values.value = resolvedValues

    if (clearInputErrorOnChange) {
      errors.value = {}
    }

    if (mode === 'uncontrolled') {
      formKey.value += 1
    }

    handleValuesChange(previous)
  }

  const setFieldValue = (
    path: keyof Values | string,
    value: any,
    options: { forceUpdate?: boolean } = {},
  ) => {
    const currentValue = getPath(path, values.value)
    const resolvedValue = typeof value === 'function' ? value(currentValue) : value

    if (currentValue === resolvedValue) {
      return
    }

    const previous = clone(values.value)
    values.value = setPath(path, resolvedValue, values.value) as Values
    updateFieldDirty(path, values.value)

    if (touchTrigger === 'change') {
      touched.value[String(path)] = true
    }

    const validateOnChange = shouldValidate(path, validateInputOnChange)

    if (!validateOnChange && clearInputErrorOnChange) {
      delete errors.value[String(path)]
    }

    if (mode === 'uncontrolled' && options.forceUpdate !== false) {
      fieldKeys.value[String(path)] = (fieldKeys.value[String(path)] ?? 0) + 1
    }

    handleValuesChange(previous, path)

    if (validateOnChange) {
      debouncedValidateField(path)
    }
  }

  const reset = () => {
    activeValidation = null

    if (submissions.size > 0) {
      submissions.clear()
      submitting.value = false
    }

    const previous = clone(values.value)
    values.value = clone(initialSnapshot.value)
    errors.value = {}
    touched.value = {}
    validating.clearValidating()
    setDirty({})
    formKey.value += 1
    handleValuesChange(previous)
  }

  const resetField = (path: keyof Values | string) => {
    const initialValue = getPath(path, initialSnapshot.value)
    if (typeof initialValue === 'undefined') {
      return
    }

    setFieldValue(path, initialValue)
    delete touched.value[String(path)]
    updateFieldDirty(path, values.value, true)
  }

  const validate = (): ValidationResult => {
    const previous = activeValidation
    const validation: FormValidation = {}
    activeValidation = validation
    const { signal } = validating.startValidation('__form__')
    const isActive = () => activeValidation === validation

    const handleResult = (result: FormValidationResult) => {
      if (!isActive()) {
        return activeValidation?.result ?? result
      }
      errors.value = result.errors
      return result
    }

    const cleanup = () => {
      if (isActive()) {
        validating.setFormValidating(false)
      }
    }

    let result: ValidationResult
    try {
      result = validateValues(rules, values.value, resolveValidationError, signal)
    } catch (error) {
      cleanup()
      throw error
    }

    if (result instanceof Promise) {
      const asyncResult = result

      if (isActive()) {
        validating.setFormValidating(true)
      }

      const pending = new Promise<FormValidationResult>((resolve, reject) => {
        validation.supersede = resolve
        asyncResult.then(resolve, reject)
      })
      validation.result = pending.then(handleResult).finally(cleanup)

      // A rule can start another validation before this one returns
      if (!isActive() && activeValidation?.result) {
        validation.supersede?.(activeValidation.result)
      }
    } else {
      validation.result = handleResult(result)
      cleanup()
    }

    previous?.supersede?.(validation.result)
    return validation.result
  }

  const validateField = (
    path: PropertyKey,
  ): FormFieldValidationResult | Promise<FormFieldValidationResult> => {
    // `field.path` is used after validation, list items can move while it is pending
    const { field, signal } = validating.startValidation(String(path))
    const result = validateFieldValue(path, rules, values.value, resolveValidationError, signal)

    const applyResult = (fieldResult: FormFieldValidationResult) => {
      if (signal.aborted) {
        return { hasError: false, error: null }
      }

      if (fieldResult.hasError) {
        errors.value[field.path] = fieldResult.error
      } else {
        delete errors.value[field.path]
      }

      return fieldResult
    }

    const cleanup = () => {
      if (!signal.aborted) {
        validating.setFieldValidating(field.path, false)
      }
    }

    if (result instanceof Promise) {
      validating.setFieldValidating(field.path, true)
      return result.then(applyResult).finally(cleanup)
    }

    if (validating.isValidating(field.path)) {
      cleanup()
    }

    return applyResult(result)
  }

  const debouncedValidateField = (path: PropertyKey) =>
    validating.scheduleValidation(String(path), validateDebounce, validateField)

  const getInputProps = (
    path: keyof Values | string,
    { type = 'input', withError = true, withFocus = type !== 'radio', value: radioValue }: any = {},
  ) => {
    const currentValue = getPath(path, values.value)
    const payload: Record<string, any> = {
      'data-path': getDataPath(name, path),
    }

    if (withError) {
      payload.error = errors.value[String(path)]
    }

    const onChange = (eventOrValue: any) =>
      setFieldValue(path, getInputValue(eventOrValue, type), { forceUpdate: false })

    payload.onChange = onChange
    payload.onInput = onChange

    if (type === 'checkbox') {
      payload[mode === 'controlled' ? 'checked' : 'defaultChecked'] = currentValue
    } else if (type === 'radio') {
      payload.checked = currentValue === radioValue
      payload.value = radioValue
    } else {
      payload[mode === 'controlled' ? 'value' : 'defaultValue'] = currentValue
    }

    if (withFocus) {
      payload.onFocus = () => {
        touched.value[String(path)] = true
      }
      payload.onBlur = () => {
        if (shouldValidate(path, validateInputOnBlur)) {
          debouncedValidateField(path)
        }
      }
    }

    return Object.assign(
      payload,
      enhanceGetInputProps?.({
        inputProps: payload,
        field: path,
        options: { type, withError, withFocus, value: radioValue },
        form: api,
      }),
    )
  }

  /** Errors, touched fields and pending validations stay with their list items */
  const reindexListState = (update: ReindexListState) => {
    errors.value = update(errors.value)
    touched.value = update(touched.value)
    validating.reindex(update)
  }

  const setListValues = (path: PropertyKey, updated: Record<PropertyKey, any>) => {
    const previous = clone(values.value)
    values.value = updated as Values
    updateFieldDirty(path, values.value)
    handleValuesChange(previous, path)
  }

  const api: UseFormReturnType<Values, TransformedValues> = {
    watch: (path, subscriber) => {
      const key = String(path)
      const subscribers = watchers.get(key) ?? new Set()
      subscribers.add(subscriber)
      watchers.set(key, subscribers)

      return () => {
        const current = watchers.get(key)
        current?.delete(subscriber)
        if (current?.size === 0) {
          watchers.delete(key)
        }
      }
    },
    useWatchValue: (path) => computed(() => getPath(path, values.value)),
    values,
    initialized,
    errors,
    touched,
    dirty,
    submitting,
    validating: validating.validating,
    isValidating: validating.isValidating,
    getValues: () => values.value,
    getInitialValues: () => initialSnapshot.value,
    setInitialValues: (nextValues) => {
      initialSnapshot.value = clone(nextValues)
      refreshDirty()
    },
    setValues,
    setFieldValue,
    reset,
    onReset: (event?: Event) => {
      event?.preventDefault()
      reset()
    },
    resetField,
    initialize: (nextValues) => {
      if (initialized.value) {
        return
      }

      const previous = clone(values.value)
      initialSnapshot.value = clone(nextValues)
      values.value = clone(nextValues)
      initialized.value = true
      refreshDirty()
      if (mode === 'uncontrolled') {
        formKey.value += 1
      }
      handleValuesChange(previous)
    },
    setSubmitting: (nextSubmitting) => {
      submitting.value =
        typeof nextSubmitting === 'function' ? nextSubmitting(submitting.value) : nextSubmitting
    },
    setErrors: (nextErrors) => {
      errors.value = typeof nextErrors === 'function' ? nextErrors(errors.value) : nextErrors
    },
    setFieldError: (path, error) => {
      errors.value[String(path)] = error
    },
    clearFieldError: (path) => {
      delete errors.value[String(path)]
    },
    clearErrors: () => {
      errors.value = {}
    },
    setTouched: (nextTouched) => {
      touched.value = typeof nextTouched === 'function' ? nextTouched(touched.value) : nextTouched
    },
    setDirty,
    resetTouched: () => {
      touched.value = {}
    },
    resetDirty: (nextValues) => {
      initialSnapshot.value = clone({ ...values.value, ...nextValues })
      setDirty({})
    },
    getTouched: () => touched.value,
    getDirty: () => dirty.value,
    isTouched: (path) =>
      path ? getStatus(touched.value, String(path)) : Object.values(touched.value).some(Boolean),
    isDirty: (path) => {
      if (path) {
        const overriddenValue = dirty.value[String(path)]

        if (typeof overriddenValue === 'boolean') {
          return overriddenValue
        }

        return !areFormValuesEqual(
          getPath(path, values.value),
          getPath(path, initialSnapshot.value),
        )
      }

      return Object.keys(dirty.value).length > 0
        ? getStatus(dirty.value)
        : !areFormValuesEqual(values.value, initialSnapshot.value)
    },
    reorderListItem: (path, { from, to }) => {
      const list = getPath(path, values.value)
      if (!Array.isArray(list) || !Number.isInteger(from) || from < 0 || from >= list.length) {
        return
      }

      const payload = { from, to: getSpliceIndex(to, list.length - 1) }
      reindexListState((state) => reorderErrors(path, payload, state))
      setListValues(path, reorderPath(path, payload, values.value))
    },
    insertListItem: (path, item, index) => {
      const list = getPath(path, values.value)
      if (!Array.isArray(list)) {
        return
      }

      const position = typeof index === 'number' ? getSpliceIndex(index, list.length) : undefined
      reindexListState((state) => changeErrorIndices(path, position, state, 1))
      setListValues(path, insertPath(path, item, position, values.value))
    },
    removeListItem: (path, index) => {
      const list = getPath(path, values.value)
      if (!Array.isArray(list) || !Number.isInteger(index) || index < 0 || index >= list.length) {
        return
      }

      reindexListState((state) => changeErrorIndices(path, index, state, -1))
      setListValues(path, removePath(path, index, values.value))
    },
    replaceListItem: (path, index, item) =>
      setListValues(path, replacePath(path, item, index, values.value)),
    validate,
    validateField,
    isValid: (path) => {
      if (path) {
        const result = validateFieldValue(path, rules, values.value, resolveValidationError)
        return result instanceof Promise
          ? result.then(({ hasError }) => !hasError)
          : !result.hasError
      }

      const result = validateValues(rules, values.value, resolveValidationError)
      return result instanceof Promise
        ? result.then(({ hasErrors }) => !hasErrors)
        : !result.hasErrors
    },
    getInputProps,
    onSubmit: (submit, validationFailure) => (event?: Event) => {
      if (onSubmitPreventDefault === 'always') {
        event?.preventDefault()
      }

      submitting.value = true
      const submission = Symbol('submission')
      submissions.add(submission)

      // `submitting` is active until all submissions are finished
      const finish = () => {
        if (submissions.delete(submission) && submissions.size === 0) {
          submitting.value = false
        }
      }

      const handleValidation = (result: FormValidationResult) => {
        if (result.hasErrors) {
          if (onSubmitPreventDefault === 'validation-failed') {
            event?.preventDefault()
          }

          validationFailure?.(result.errors, values.value, event)
          finish()
          return
        }

        const submitResult = submit(transformValues(values.value), event)
        if (submitResult instanceof Promise) {
          submitResult.finally(finish)
        } else {
          finish()
        }
      }

      try {
        const submittedValues = values.value
        const result = validate()
        if (result instanceof Promise) {
          const snapshot = clone(submittedValues)

          result
            .then((asyncResult) => {
              // The form was reset or its values changed, the result belongs to outdated values
              if (
                !submissions.has(submission) ||
                values.value !== submittedValues ||
                !areFormValuesEqual(values.value, snapshot)
              ) {
                finish()
                return
              }
              handleValidation(asyncResult)
            })
            .catch(finish)
        } else {
          handleValidation(result)
        }
      } catch (error) {
        finish()
        throw error
      }
    },
    getTransformedValues: (input) => transformValues(input ?? values.value),
    key: (path) => `${formKey.value}-${String(path)}-${fieldKeys.value[String(path)] ?? 0}`,
    getInputNode: (path) =>
      typeof document === 'undefined'
        ? null
        : document.querySelector(`[data-path="${getDataPath(name, path)}"]`),
  }

  return api
}

export function useForm<
  Values extends Record<string, any>,
  TransformedValues = Values,
  Result extends FormErrors | Promise<FormErrors> = FormErrors,
>(
  input: UseFormInput<Values, TransformedValues> & { validate: (values: Values) => Result },
): UseFormReturnType<Values, TransformedValues, HasAsyncRules<(values: Values) => Result>>
export function useForm<
  Values extends Record<string, any>,
  TransformedValues = Values,
  Rules extends FormRulesRecord<Values> = FormRulesRecord<Values>,
>(
  input: UseFormInput<Values, TransformedValues> & { validate: Rules },
): UseFormReturnType<Values, TransformedValues, HasAsyncRules<Rules>>
export function useForm<
  Values extends Record<string, any> = Record<string, any>,
  TransformedValues = Values,
>(
  input?: UseFormInput<Values, TransformedValues>,
): UseFormReturnType<Values, TransformedValues, false>
export function useForm(input?: any): any {
  return createForm<Record<string, unknown>, unknown>(input)
}
