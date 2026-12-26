import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { isNotEmpty, useField, useForm } from '../index'

const validateAsync = (value: string) =>
  new Promise<string | null>((resolve) => {
    setTimeout(() => resolve(value === 'test' ? 'error' : null), 1000)
  })

describe('@mantine-vue/form/use-field', () => {
  it('binds a field to a form', async () => {
    const form = useForm({
      initialValues: { name: '' },
      validate: { name: async (value) => (value ? null : 'required') },
    })
    const field = useField({ form, path: 'name' })

    const pending = form.validateField('name')
    expect(field.validating.value).toBe(true)
    await pending
    expect(field.validating.value).toBe(false)
    expect(field.error.value).toBe('required')
    field.value.value = 'Ada'
    expect(form.values.value.name).toBe('Ada')
    expect(field.dirty.value).toBe(true)
    expect(field.touched.value).toBe(true)
  })

  describe('value and status', () => {
    it('updates and resets value', () => {
      const onValueChange = vi.fn()
      const field = useField({ initialValue: 'test', onValueChange })
      expect(field.getValue()).toBe('test')
      expect(field.isDirty()).toBe(false)

      field.setValue('new value')
      expect(field.value.value).toBe('new value')
      expect(onValueChange).toHaveBeenLastCalledWith('new value')
      expect(field.isDirty()).toBe(true)

      field.getInputProps().onChange('new value 2')
      expect(onValueChange).toHaveBeenLastCalledWith('new value 2')
      field.value.value = 'v-model'
      expect(field.getValue()).toBe('v-model')

      field.reset()
      expect(field.getValue()).toBe('test')
      expect(field.isDirty()).toBe(false)
    })

    it('tracks touched state', () => {
      const field = useField({ initialValue: 'test' })
      expect(field.isTouched()).toBe(false)
      field.getInputProps().onFocus()
      expect(field.isTouched()).toBe(true)
      field.resetTouched()
      expect(field.isTouched()).toBe(false)

      const touched = useField({ initialValue: 'test', initialTouched: true })
      expect(touched.isTouched()).toBe(true)
      touched.reset()
      expect(touched.isTouched()).toBe(false)
    })

    it('updates key only when value is set outside of an uncontrolled input', () => {
      const field = useField({ mode: 'uncontrolled', initialValue: 'test' })
      field.getInputProps().onChange('typed')
      expect(field.key.value).toBe(0)
      field.setValue('external')
      expect(field.key.value).toBe(1)
    })
  })

  describe('getInputProps', () => {
    const handlers = {
      onChange: expect.any(Function),
      onInput: expect.any(Function),
      onBlur: expect.any(Function),
      onFocus: expect.any(Function),
    }

    it('returns props of text inputs', () => {
      const options = { initialValue: 'test', initialError: 'test-error' }
      const expected = { error: 'test-error', ...handlers }
      expect(useField(options).getInputProps()).toStrictEqual({ value: 'test', ...expected })
      expect(useField({ ...options, mode: 'uncontrolled' }).getInputProps()).toStrictEqual({
        defaultValue: 'test',
        ...expected,
      })
      expect(
        Object.keys(useField(options).getInputProps({ withError: false, withFocus: false })),
      ).toEqual(['onChange', 'onInput', 'value'])
    })

    it('returns props of checkbox and radio inputs', () => {
      const checkbox = useField({ initialValue: false, type: 'checkbox' })
      expect(checkbox.getInputProps()).toStrictEqual({ checked: false, error: null, ...handlers })

      const radio = useField({ initialValue: 'red', type: 'radio' })
      expect(radio.getInputProps({ value: 'red' })).toStrictEqual({
        checked: true,
        value: 'red',
        error: null,
        ...handlers,
      })
      expect(radio.getInputProps({ value: 'blue' }).checked).toBe(false)

      const uncontrolled = useField({ mode: 'uncontrolled', initialValue: 'red', type: 'radio' })
      expect(uncontrolled.getInputProps({ value: 'red' }).defaultChecked).toBe(true)
    })

    it('reads values from native events', () => {
      const input = document.createElement('input')
      const field = useField({ initialValue: '' })
      input.addEventListener('input', field.getInputProps().onInput)
      input.value = 'typed'
      input.dispatchEvent(new Event('input'))
      expect(field.getValue()).toBe('typed')
    })
  })

  describe('error', () => {
    it('sets, clears and resets error', async () => {
      const validate = (value: string) => (value === 'test' ? 'error' : null)
      const field = useField({ initialValue: 'test', initialError: 'test-error', validate })
      expect(field.error.value).toBe('test-error')
      field.setError('new error')
      expect(field.error.value).toBe('new error')
      field.reset()
      expect(field.error.value).toBe(null)

      expect(await field.validate()).toBe('error')
      expect(field.error.value).toBe('error')
      field.setValue('new value')
      expect(field.error.value).toBe(null)

      const kept = useField({ initialValue: 'test', clearErrorOnChange: false, validate })
      await kept.validate()
      kept.setValue('new value')
      expect(kept.error.value).toBe('error')
    })

    it('converts rejected validation with resolveValidationError', async () => {
      const field = useField({
        initialValue: 'test',
        validate: () => Promise.reject(new Error('test-error')),
        resolveValidationError: (error) => (error as Error).message,
      })
      await field.validate()
      expect(field.error.value).toBe('test-error')
    })
  })

  describe('validate', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('works with validators and on change and blur', async () => {
      const field = useField({ initialValue: '', validate: isNotEmpty('test error') })
      await field.validate()
      expect(field.error.value).toBe('test error')

      const onChange = useField({
        initialValue: 'a',
        validateOnChange: true,
        validate: isNotEmpty('test error'),
      })
      onChange.getInputProps().onChange('')
      expect(onChange.error.value).toBe('test error')
      onChange.getInputProps().onChange('b')
      expect(onChange.error.value).toBe(null)

      const onBlur = useField({
        initialValue: '',
        validateOnBlur: true,
        validate: isNotEmpty('test error'),
      })
      onBlur.getInputProps().onBlur()
      expect(onBlur.error.value).toBe('test error')
    })

    it('reads options at the time of use', async () => {
      const message = ref('old rule')
      const validateOnChange = ref(false)
      const field = useField({
        initialValue: 'test',
        validate: () => message.value,
        get validateOnChange() {
          return validateOnChange.value
        },
      })
      field.setValue('first')
      expect(field.error.value).toBe(null)
      message.value = 'new rule'
      validateOnChange.value = true
      field.setValue('second')
      expect(field.error.value).toBe('new rule')
    })

    it('supports async validation', async () => {
      const field = useField({ initialValue: 'test', validate: validateAsync })
      const pending = field.validate()
      expect(field.isValidating.value).toBe(true)
      await vi.advanceTimersByTimeAsync(1000)
      expect(await pending).toBe('error')
      expect(field.error.value).toBe('error')
      expect(field.isValidating.value).toBe(false)
    })

    it('ignores a slower result for a previous value', async () => {
      const field = useField({
        initialValue: '',
        validateOnChange: true,
        validate: (value: string) =>
          value === 'test' ? validateAsync(value) : Promise.resolve(null),
      })
      field.setValue('test')
      expect(field.isValidating.value).toBe(true)
      field.setValue('available')
      await vi.advanceTimersByTimeAsync(0)
      expect(field.isValidating.value).toBe(false)
      await vi.advanceTimersByTimeAsync(1000)
      expect(field.error.value).toBe(null)
    })

    it('keeps validating while a newer request is pending', async () => {
      const field = useField({ initialValue: 'test', validate: validateAsync })
      void field.validate()
      await vi.advanceTimersByTimeAsync(500)
      void field.validate()
      await vi.advanceTimersByTimeAsync(500)
      expect(field.isValidating.value).toBe(true)
      expect(field.error.value).toBe(null)
      await vi.advanceTimersByTimeAsync(500)
      expect(field.isValidating.value).toBe(false)
      expect(field.error.value).toBe('error')
    })

    it.each(['reset', 'edit'])('discards a pending blur validation on %s', async (action) => {
      const field = useField({
        initialValue: 'test',
        validateOnBlur: true,
        validate: validateAsync,
      })
      field.getInputProps().onBlur()
      if (action === 'reset') {
        field.reset()
      } else {
        field.setValue('updated')
      }
      expect(field.isValidating.value).toBe(false)
      await vi.advanceTimersByTimeAsync(1000)
      expect(field.error.value).toBe(null)
    })

    it.each(['validator', 'resolver'])('clears isValidating when the %s throws', async (source) => {
      let calls = 0
      const field = useField({
        initialValue: 'test',
        validate: () => {
          calls += 1
          if (calls === 1) {
            return validateAsync('test')
          }
          if (source === 'validator') {
            throw new Error('failed')
          }
          return Promise.reject(new Error('failed'))
        },
        resolveValidationError: (error) => {
          throw error
        },
      })
      void field.validate()
      await expect(field.validate()).rejects.toThrow('failed')
      expect(field.isValidating.value).toBe(false)
      await vi.advanceTimersByTimeAsync(1000)
      expect(field.error.value).toBe(null)
    })
  })
})
