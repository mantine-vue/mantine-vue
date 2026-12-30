import { effectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import {
  FORM_INDEX,
  formRootRule,
  hasLength,
  isEmail,
  isInRange,
  isJsonString,
  isNotEmpty,
  isNotEmptyHtml,
  matches,
  matchesField,
  schemaResolver,
  useForm,
  type FormErrors,
  type FormFieldValidationResult,
  type FormStandardSchema,
  type FormValidationResult,
} from '../index'

/** Lets promise chains of pending validations settle */
const flushPromises = async () => {
  for (let i = 0; i < 20; i += 1) {
    await Promise.resolve()
  }
}

const required = (value: unknown) => (value ? null : 'required')
const requiredAsync = async (value: unknown) => (value ? null : 'required')

describe.each(['controlled', 'uncontrolled'] as const)(
  '@mantine-vue/form async validation (%s)',
  (mode) => {
    it('returns plain results and never sets validating with sync rules', () => {
      const form = useForm({ mode, initialValues: { a: '', b: 'b' }, validate: { a: required } })

      expect(form.validate()).toEqual({ hasErrors: true, errors: { a: 'required' } })
      expect(form.validating.value).toBe(false)
      expect(form.validateField('a')).toEqual({ hasError: true, error: 'required' })
      expect(form.validateField('b')).toEqual({ hasError: false, error: null })
      expect(form.isValid()).toBe(false)
      expect(form.isValid('a')).toBe(false)
      expect(form.isValid('b')).toBe(true)
      expectTypeOf(form.validate()).toEqualTypeOf<FormValidationResult>()
      expectTypeOf(form.validateField('a')).toEqualTypeOf<FormFieldValidationResult>()
      expectTypeOf(form.isValid()).toEqualTypeOf<boolean>()
    })

    it('returns promises with async rules', async () => {
      const form = useForm({
        mode,
        initialValues: { a: '', b: '' },
        validate: { a: requiredAsync, b: required },
      })
      const result = form.validate()

      expect(result).toBeInstanceOf(Promise)
      expect(await result).toEqual({
        hasErrors: true,
        errors: { a: 'required', b: 'required' },
      })
      expect(form.errors.value).toEqual({ a: 'required', b: 'required' })
      expect(await form.validateField('a')).toEqual({ hasError: true, error: 'required' })
      expect(await form.isValid()).toBe(false)
      expect(await form.isValid('a')).toBe(false)
      expectTypeOf(result).toEqualTypeOf<Promise<FormValidationResult>>()
      expectTypeOf(form.isValid()).toEqualTypeOf<Promise<boolean>>()
    })

    it('supports sync and async validate functions', async () => {
      const sync = useForm({
        mode,
        initialValues: { a: '' },
        validate: (values) => ({ a: required(values.a) }),
      })
      expect(sync.validate()).toEqual({ hasErrors: true, errors: { a: 'required' } })

      const async = useForm({
        mode,
        initialValues: { a: '' },
        validate: async (values) => ({ a: required(values.a) }),
      })
      const result = async.validate()
      expect(result).toBeInstanceOf(Promise)
      expect(await result).toEqual({ hasErrors: true, errors: { a: 'required' } })
      expect(await async.validateField('a')).toEqual({ hasError: true, error: 'required' })
    })

    it('supports async rules of nested fields, list items and root rules', async () => {
      const form = useForm({
        mode,
        initialValues: { user: { name: '' }, items: [{ name: '' }, { name: 'two' }] },
        validate: {
          user: { name: requiredAsync, [formRootRule]: async () => 'user error' },
          items: { name: requiredAsync, [formRootRule]: async () => null },
        },
      })

      expect((await form.validate()).errors).toEqual({
        user: 'user error',
        'user.name': 'required',
        'items.0.name': 'required',
      })
    })

    it('returns boolean with built-in validators', () => {
      const form = useForm({
        mode,
        initialValues: { email: '', name: '', range: 0, json: '', html: '', pattern: '', pass: '' },
        validate: {
          email: isEmail('Invalid email'),
          name: isNotEmpty('Required'),
          range: isInRange({ min: 1 }, 'Out of range'),
          json: isJsonString('Invalid JSON'),
          html: isNotEmptyHtml('Required'),
          pattern: matches(/^[a-z]+$/, 'Invalid'),
          pass: hasLength({ min: 8 }, 'Too short'),
        },
      })
      const matching = useForm({
        initialValues: { a: '1', b: '2' },
        validate: { b: matchesField('a', 'Does not match') },
      })

      const isValid: boolean = form.isValid()
      const isMatching: boolean = matching.isValid()
      expect(isValid).toBe(false)
      expect(isMatching).toBe(false)
    })

    it('sets validating while the form or a field is validated', async () => {
      let resolve!: (error: string | null) => void
      const form = useForm({
        mode,
        initialValues: { a: '', b: '' },
        validate: { a: () => new Promise<string | null>((r) => (resolve = r)) },
      })

      const result = form.validate()
      expect(form.validating.value).toBe(true)
      expect(form.isValidating()).toBe(true)
      expect(form.isValidating('a')).toBe(false)
      resolve(null)
      await result
      expect(form.validating.value).toBe(false)

      const fieldResult = form.validateField('a')
      expect(form.validating.value).toBe(true)
      expect(form.isValidating('a')).toBe(true)
      expect(form.isValidating('b')).toBe(false)
      resolve('error')
      await fieldResult
      expect(form.validating.value).toBe(false)
      expect(form.errors.value).toEqual({ a: 'error' })
    })

    it('runs only the rule of the validated field', async () => {
      const other = vi.fn(async () => null)
      const form = useForm({
        mode,
        initialValues: { a: '', b: '' },
        validate: { a: requiredAsync, b: other },
      })
      await form.validateField('a')
      expect(other).not.toHaveBeenCalled()
    })

    it('aborts the previous validation of the field and ignores its result', async () => {
      const signals: AbortSignal[] = []
      const resolvers: Array<(error: string | null) => void> = []
      const form = useForm({
        mode,
        initialValues: { a: '' },
        validate: {
          a: (_value, _values, _path, signal) => {
            signals.push(signal!)
            return new Promise<string | null>((resolve) => resolvers.push(resolve))
          },
        },
      })

      const first = form.validateField('a')
      const second = form.validateField('a')
      expect(signals.map((signal) => signal.aborted)).toEqual([true, false])
      resolvers[1](null)
      await second
      resolvers[0]('stale')
      expect(await first).toEqual({ hasError: false, error: null })
      expect(form.errors.value).toEqual({})
      expect(form.validating.value).toBe(false)
    })

    it('converts rejected rules to errors', async () => {
      const rules = { a: () => Promise.reject(new Error('Network error')) }
      const form = useForm({ mode, initialValues: { a: '' }, validate: rules })
      expect((await form.validate()).errors).toEqual({ a: 'Network error' })
      expect((await form.validateField('a')).error).toBe('Network error')

      const custom = useForm({
        mode,
        initialValues: { a: '' },
        validate: rules,
        resolveValidationError: (error) => `Failed: ${(error as Error).message}`,
      })
      expect((await custom.validate()).errors).toEqual({ a: 'Failed: Network error' })
    })

    describe('onSubmit', () => {
      it('waits for async validation', async () => {
        const success = vi.fn()
        const failure = vi.fn()
        const form = useForm({
          mode,
          initialValues: { name: '' },
          validate: { name: requiredAsync },
        })
        form.onSubmit(success, failure)()
        expect(form.submitting.value).toBe(true)
        await flushPromises()
        expect(success).not.toHaveBeenCalled()
        expect(failure).toHaveBeenCalledWith({ name: 'required' }, { name: '' }, undefined)
        expect(form.submitting.value).toBe(false)

        form.setFieldValue('name', 'Sam')
        form.onSubmit(success, failure)()
        await flushPromises()
        expect(success).toHaveBeenCalledWith({ name: 'Sam' }, undefined)
        expect(form.submitting.value).toBe(false)
      })

      it('does not submit invalid values when async validation overlaps', async () => {
        const success = vi.fn()
        const failure = vi.fn()
        const form = useForm({
          mode,
          initialValues: { name: '' },
          validate: { name: requiredAsync },
        })
        const submit = form.onSubmit(success, failure)
        submit()
        submit()
        await flushPromises()
        expect(success).not.toHaveBeenCalled()
        expect(failure).toHaveBeenCalledTimes(2)
        expect(form.errors.value).toEqual({ name: 'required' })
      })

      it('settles superseded validation even if the aborted rule stops responding', async () => {
        let calls = 0
        const success = vi.fn()
        const form = useForm({
          mode,
          initialValues: { name: 'Sam' },
          validate: {
            name: () => {
              calls += 1
              return calls === 1 ? new Promise<null>(() => {}) : Promise.resolve(null)
            },
          },
        })
        const submit = form.onSubmit(success)
        submit()
        submit()
        await flushPromises()
        expect(success).toHaveBeenCalledTimes(2)
        expect(form.submitting.value).toBe(false)
      })

      it('does not submit reset values or restore errors from pending validations', async () => {
        const success = vi.fn()
        const form = useForm({
          mode,
          initialValues: { name: '' },
          validate: { name: requiredAsync },
        })
        form.setFieldValue('name', 'Sam')
        form.onSubmit(success)()
        void form.validate()
        form.reset()
        await flushPromises()
        expect(success).not.toHaveBeenCalled()
        expect(form.submitting.value).toBe(false)

        void form.validate()
        form.reset()
        await flushPromises()
        expect(form.errors.value).toEqual({})
        expect(form.validating.value).toBe(false)
      })

      it('clears submitting on reset when an aborted validation cannot finish', () => {
        const form = useForm({
          mode,
          initialValues: { name: 'Sam' },
          validate: { name: () => new Promise<null>(() => {}) },
        })
        form.onSubmit(vi.fn())()
        void form.validate()
        form.reset()
        expect(form.submitting.value).toBe(false)
        expect(form.validating.value).toBe(false)
      })

      it('submits only values that were validated', async () => {
        let finish!: () => void
        const success = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
        const form = useForm({
          mode,
          initialValues: { name: '' },
          validate: { name: async () => null },
        })
        form.onSubmit(success)()
        form.setFieldValue('name', 'Sam')
        form.onSubmit(success)()
        await flushPromises()
        expect(success).toHaveBeenCalledTimes(1)
        expect(form.submitting.value).toBe(true)
        finish()
        await flushPromises()
        expect(form.submitting.value).toBe(false)

        success.mockClear()
        form.onSubmit(success)()
        form.values.value.name = 'changed in place'
        await flushPromises()
        expect(success).not.toHaveBeenCalled()
        expect(form.submitting.value).toBe(false)
      })
    })

    it('returns the active validation result when a rule starts another validation', async () => {
      let nested: (() => void) | undefined
      const form = useForm({
        mode,
        initialValues: { name: '' },
        validate: {
          name: async (): Promise<string | null> => {
            if (nested) {
              const run = nested
              nested = undefined
              run()
              return null
            }
            return 'required'
          },
        },
      })
      nested = () => form.validate()
      expect(await form.validate()).toEqual({ hasErrors: true, errors: { name: 'required' } })
      expect(form.validating.value).toBe(false)
    })

    it('uses a nested sync validation error instead of the outer success', async () => {
      let calls = 0
      const success = vi.fn()
      const form = useForm({
        mode,
        initialValues: { name: '' },
        validate: {
          name: (): string | null | Promise<null> => {
            calls += 1
            if (calls === 1) {
              return Promise.resolve(null)
            }
            if (calls === 2) {
              run()
              return null
            }
            return 'required'
          },
        },
      })
      const run = (): void => {
        void form.validate()
      }
      form.onSubmit(success)()
      run()
      await flushPromises()
      expect(success).not.toHaveBeenCalled()
      expect(form.errors.value).toEqual({ name: 'required' })
    })

    describe('validateDebounce', () => {
      beforeEach(() => {
        vi.useFakeTimers()
      })
      afterEach(() => {
        vi.useRealTimers()
      })

      const options = {
        mode,
        initialValues: {
          items: [
            { id: 1, name: 'one' },
            { id: 2, name: 'two' },
            { id: 3, name: 'three' },
          ],
        },
        validateDebounce: 100,
        validateInputOnChange: true,
      }
      const validate = { items: { name: required } }

      it('validates only the last change', () => {
        const rule = vi.fn((_value: string) => null)
        const form = useForm({
          mode,
          initialValues: { name: '' },
          validateInputOnChange: true,
          validateDebounce: 100,
          validate: { name: rule },
        })
        form.setFieldValue('name', 'a')
        vi.advanceTimersByTime(50)
        form.setFieldValue('name', 'ab')
        vi.advanceTimersByTime(60)
        expect(rule).not.toHaveBeenCalled()
        vi.advanceTimersByTime(40)
        expect(rule).toHaveBeenCalledTimes(1)
        expect(rule).toHaveBeenLastCalledWith(
          'ab',
          expect.anything(),
          'name',
          expect.any(AbortSignal),
        )
      })

      it('applies to validation on blur but not to explicit validation', () => {
        const form = useForm({
          mode,
          initialValues: { name: '' },
          validateInputOnBlur: true,
          validateDebounce: 100,
          validate: { name: required },
        })
        form.getInputProps('name').onBlur()
        expect(form.errors.value).toEqual({})
        vi.advanceTimersByTime(100)
        expect(form.errors.value).toEqual({ name: 'required' })
        form.clearErrors()
        form.validateField('name')
        expect(form.errors.value).toEqual({ name: 'required' })
      })

      it('is cancelled by reset and when the component is unmounted', () => {
        const rule = vi.fn(() => 'error')
        const scope = effectScope()
        const form = scope.run(() =>
          useForm({
            mode,
            initialValues: { name: '' },
            validateInputOnChange: true,
            validateDebounce: 100,
            validate: { name: rule },
          }),
        )!
        form.setFieldValue('name', 'a')
        form.reset()
        vi.advanceTimersByTime(100)
        form.setFieldValue('name', 'a')
        scope.stop()
        vi.advanceTimersByTime(100)
        expect(rule).not.toHaveBeenCalled()
      })

      it('supports FORM_INDEX in validateInputOnChange', () => {
        const form = useForm({
          ...options,
          validateInputOnChange: [`items.${FORM_INDEX}.name`],
          validateDebounce: 0,
          validate,
        })
        form.setFieldValue('items.1.name', '')
        form.setFieldValue('items.1.id', 5)
        expect(form.errors.value).toEqual({ 'items.1.name': 'required' })
      })

      it('keeps the remaining delay when an edited row moves more than once', () => {
        const form = useForm({ ...options, validate })
        form.setFieldValue('items.1.name', '')
        vi.advanceTimersByTime(80)
        form.removeListItem('items', 0)
        form.insertListItem('items', { id: 4, name: 'four' }, 0)
        form.reorderListItem('items', { from: 1, to: 2 })
        vi.advanceTimersByTime(19)
        expect(form.errors.value).toEqual({})
        vi.advanceTimersByTime(1)
        expect(form.errors.value).toEqual({ 'items.2.name': 'required' })
      })

      it('cancels only the removed row and preserves the validation of its successor', () => {
        const form = useForm({ ...options, validate })
        form.setFieldValue('items.1.name', '')
        form.setFieldValue('items.2.name', '')
        form.removeListItem('items', 1)
        vi.advanceTimersByTime(100)
        expect(form.errors.value).toEqual({ 'items.1.name': 'required' })
      })

      it('validates changes made by watchers at their new index', () => {
        const form = useForm({ ...options, cascadeUpdates: true, validate })
        form.watch('items.0.id', () => form.setFieldValue('items.0.name', ''))
        form.removeListItem('items', 0)
        vi.advanceTimersByTime(100)
        expect(form.errors.value).toEqual({ 'items.0.name': 'required' })
      })

      it('keeps validations in place when no row is removed', () => {
        const form = useForm({ ...options, validate })
        form.setFieldValue('items.1.name', '')
        form.removeListItem('items', -1)
        vi.advanceTimersByTime(100)
        expect(form.errors.value).toEqual({ 'items.1.name': 'required' })
      })

      it('clears the moved validating flag after a sync result supersedes a request', async () => {
        const name = (value: string) => (value ? Promise.resolve('Taken') : 'required')
        const form = useForm({ ...options, validate: { items: { name } } })
        form.setFieldValue('items.1.name', 'taken')
        vi.advanceTimersByTime(100)
        form.removeListItem('items', 0)
        form.setFieldValue('items.0.name', '')
        vi.advanceTimersByTime(100)
        await flushPromises()
        expect(form.errors.value).toEqual({ 'items.0.name': 'required' })
        expect(form.isValidating()).toBe(false)
      })

      it('discards both queued and in-flight validation of a removed row', async () => {
        const name = vi.fn(async () => 'Stale')
        const form = useForm({ ...options, validate: { items: { name } } })
        form.setFieldValue('items.0.name', 'first')
        vi.advanceTimersByTime(100)
        form.setFieldValue('items.0.name', 'second')
        form.removeListItem('items', 0)
        vi.advanceTimersByTime(100)
        await flushPromises()
        expect(name).toHaveBeenCalledTimes(1)
        expect(form.errors.value).toEqual({})
        expect(form.isValidating()).toBe(false)
      })

      it('keeps an active validation attached to its row when inserting before it', async () => {
        const form = useForm({ ...options, validate: { items: { name: async () => 'Taken' } } })
        form.setFieldValue('items.0.name', 'taken')
        vi.advanceTimersByTime(100)
        form.insertListItem('items', { id: 4, name: 'four' }, 0)
        expect(form.isValidating('items.1.name')).toBe(true)
        await flushPromises()
        expect(form.errors.value).toEqual({ 'items.1.name': 'Taken' })
        expect(form.isValidating()).toBe(false)
      })
    })
  },
)

describe('@mantine-vue/form schemaResolver', () => {
  const issues = [
    { message: 'first', path: ['user', { key: 'name' }] },
    { message: 'second', path: ['user', 'name'] },
    { message: 'root' },
  ]
  const errors = { 'user.name': 'first', '': 'root' }
  const syncSchema: FormStandardSchema = { '~standard': { validate: () => ({ issues }) } }
  const asyncSchema: FormStandardSchema = { '~standard': { validate: async () => ({ issues }) } }

  it('supports sync standard schemas', async () => {
    expect(schemaResolver(syncSchema)({})).toEqual(errors)
    const sync: FormErrors = schemaResolver(syncSchema, { sync: true })({})
    expect(sync).toEqual(errors)
    const wrapped: Promise<FormErrors> = schemaResolver(syncSchema, { sync: false })({})
    expect(wrapped).toBeInstanceOf(Promise)
    expect(await wrapped).toEqual(errors)
  })

  it('supports async standard schemas', async () => {
    const form = useForm({
      initialValues: { user: { name: '' } },
      validate: schemaResolver(asyncSchema, { sync: false }),
    })
    const result = await form.validate()
    expect(result).toEqual({ hasErrors: true, errors })
    expect(await form.validateField('user.name')).toEqual({ hasError: true, error: 'first' })
  })

  it('uses safeParse unless sync option is set', async () => {
    const schema = {
      safeParse: () => ({
        success: false,
        error: { issues: [{ path: ['name'], message: 'safe' }] },
      }),
      ...asyncSchema,
    }
    expect(schemaResolver(schema)({})).toEqual({ name: 'safe' })
    expect(await schemaResolver(schema, { sync: false })({})).toEqual(errors)
  })
})
