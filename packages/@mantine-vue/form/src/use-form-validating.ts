import { computed, getCurrentScope, onScopeDispose, ref } from 'vue'

export type ReindexListState = <T extends Record<string, any>>(state: T) => T

interface FieldValidation {
  /** Current path of the field, it changes when list items move */
  path: string
  controller?: AbortController
  timer?: ReturnType<typeof setTimeout>
}

function cancelValidation(field: FieldValidation) {
  clearTimeout(field.timer)
  field.controller?.abort()
}

/** Tracks pending async and debounced validations of the form and its fields */
export function useFormValidating() {
  const validatingFields = ref<Record<string, boolean>>({})
  const formValidating = ref(false)
  let fields: Record<string, FieldValidation> = {}

  if (getCurrentScope()) {
    onScopeDispose(() => {
      Object.values(fields).forEach((field) => clearTimeout(field.timer))
    })
  }

  const getField = (path: string) => {
    if (!Object.hasOwn(fields, path)) {
      fields[path] = { path }
    }
    return fields[path]
  }

  const setFieldValidating = (path: string, validating: boolean) => {
    validatingFields.value = { ...validatingFields.value, [path]: validating }
  }

  const setFormValidating = (validating: boolean) => {
    formValidating.value = validating
  }

  const isValidating = (path?: PropertyKey) =>
    path
      ? !!validatingFields.value[String(path)]
      : formValidating.value || Object.values(validatingFields.value).some(Boolean)

  /** Aborts the previous validation of `path` and returns a signal for the new one */
  const startValidation = (path: string) => {
    const field = getField(path)
    field.controller?.abort()
    field.controller = new AbortController()
    return { field, signal: field.controller.signal }
  }

  const scheduleValidation = (path: string, delay: number, validate: (path: string) => void) => {
    const field = getField(path)
    clearTimeout(field.timer)

    if (delay > 0) {
      field.timer = setTimeout(() => {
        field.timer = undefined
        validate(field.path)
      }, delay)
    } else {
      validate(path)
    }
  }

  /** Pending validations stay with their list items, validations of removed items are cancelled */
  const reindex = (update: ReindexListState) => {
    const previous = fields
    if (Object.keys(previous).length === 0) {
      return
    }

    fields = update(previous)
    Object.entries(fields).forEach(([path, field]) => {
      field.path = path
    })
    validatingFields.value = update(validatingFields.value)
    Object.values(previous).forEach((field) => {
      if (fields[field.path] !== field) {
        cancelValidation(field)
      }
    })
  }

  const clearValidating = () => {
    validatingFields.value = {}
    formValidating.value = false
    Object.values(fields).forEach(cancelValidation)
    fields = {}
  }

  return {
    validating: computed(() => isValidating()),
    isValidating,
    setFieldValidating,
    setFormValidating,
    startValidation,
    scheduleValidation,
    reindex,
    clearValidating,
  }
}
