import { describe, expect, it, vi } from 'vitest'
import {
  formRootRule,
  getPath,
  isEmail,
  isInRange,
  isNotEmpty,
  matches,
  setPath,
  useForm,
} from '../index'

describe('@mantine-vue/form', () => {
  it('sets field values and tracks dirty/touched state', () => {
    const form = useForm({ initialValues: { name: '' } })

    form.setFieldValue('name', 'Ada')

    expect(form.values.value.name).toBe('Ada')
    expect(form.isDirty('name')).toBe(true)
    expect(form.isTouched('name')).toBe(true)
  })

  it('returns a reactive computed field value from useWatchValue', () => {
    const form = useForm({ initialValues: { user: { name: 'Ada' } } })
    const name = form.useWatchValue('user.name')

    expect(name.value).toBe('Ada')
    form.setFieldValue('user.name', 'Grace')
    expect(name.value).toBe('Grace')
  })

  it('validates values with Mantine-like validators', () => {
    const form = useForm({
      initialValues: { email: '' },
      validate: { email: isEmail('Invalid email') },
    })

    expect(form.validate()).toEqual({ hasErrors: true, errors: { email: 'Invalid email' } })
    form.setFieldValue('email', 'hello@example.com')
    expect(form.isValid()).toBe(true)
  })

  it('returns input props for Vue templates', () => {
    const form = useForm({
      initialValues: { name: '' },
      validate: { name: isNotEmpty('Required') },
    })

    const props = form.getInputProps('name')
    props.onInput({ target: { value: 'Grace' } } as any)

    expect(form.values.value.name).toBe('Grace')
  })

  it('accepts raw values from Vue component onChange handlers', () => {
    const form = useForm({ initialValues: { frameworks: [] as string[] } })

    form.getInputProps('frameworks').onChange(['vue', 'react'])

    expect(form.values.value.frameworks).toEqual(['vue', 'react'])
  })

  it('submits transformed values and handles validation failures', () => {
    const submitted: unknown[] = []
    const failed: unknown[] = []
    const event = { preventDefault: vi.fn() } as any
    const form = useForm({
      initialValues: { email: '' },
      validate: { email: isEmail('Invalid email') },
      transformValues: (values) => ({ email: values.email.toLowerCase() }),
    })

    form.onSubmit(
      (values) => submitted.push(values),
      (errors) => failed.push(errors),
    )(event)

    expect(event.preventDefault).toHaveBeenCalledTimes(1)
    expect(submitted).toEqual([])
    expect(failed).toEqual([{ email: 'Invalid email' }])

    form.setFieldValue('email', 'HELLO@EXAMPLE.COM')
    form.onSubmit((values) => submitted.push(values))(event)

    expect(submitted).toEqual([{ email: 'hello@example.com' }])
  })

  it('returns a submit event handler from onSubmit', () => {
    const submitted: unknown[] = []
    const event = { preventDefault: vi.fn() } as any
    const form = useForm({ initialValues: { name: 'Ada' } })

    const handleSubmit = form.onSubmit((values) => submitted.push(values))

    expect(submitted).toEqual([])

    handleSubmit(event)

    expect(event.preventDefault).toHaveBeenCalledTimes(1)
    expect(submitted).toEqual([{ name: 'Ada' }])
  })

  it('supports inline Vue template style submit calls with $event', () => {
    const submitted: unknown[] = []
    const event = { preventDefault: vi.fn() } as any
    const form = useForm({ initialValues: { name: 'Ada' } })

    form.onSubmit((values) => submitted.push(values))(event)

    expect(submitted).toEqual([{ name: 'Ada' }])
  })

  it('supports onSubmitPreventDefault modes', () => {
    const neverEvent = { preventDefault: vi.fn() } as any
    const neverForm = useForm({
      initialValues: { name: '' },
      onSubmitPreventDefault: 'never',
    })

    neverForm.onSubmit(() => null)(neverEvent)
    expect(neverEvent.preventDefault).not.toHaveBeenCalled()

    const failedEvent = { preventDefault: vi.fn() } as any
    const failedForm = useForm({
      initialValues: { name: '' },
      validate: { name: isNotEmpty('Required') },
      onSubmitPreventDefault: 'validation-failed',
    })

    failedForm.onSubmit(() => null)(failedEvent)
    expect(failedEvent.preventDefault).toHaveBeenCalledTimes(1)
  })

  it('supports nested rules and formRootRule', () => {
    const form = useForm({
      initialValues: {
        user: { firstName: '' },
        fruits: [{ name: '' }],
      },
      validate: {
        user: {
          firstName: isNotEmpty('First name is required'),
        },
        fruits: {
          name: isNotEmpty('Fruit name is required'),
          [formRootRule]: (value) => (value.length < 2 ? 'Add at least two fruits' : null),
        },
      },
    })

    expect(form.validate()).toEqual({
      hasErrors: true,
      errors: {
        'user.firstName': 'First name is required',
        'fruits.0.name': 'Fruit name is required',
        fruits: 'Add at least two fruits',
      },
    })
  })

  it('supports list helpers and reset status helpers', () => {
    const form = useForm({
      initialValues: { fruits: [{ name: 'Banana' }, { name: 'Orange' }] },
      initialErrors: { 'fruits.1.name': 'Invalid fruit' },
    })

    form.insertListItem('fruits', { name: 'Apple' }, 1)
    expect(form.values.value.fruits.map((item) => item.name)).toEqual(['Banana', 'Apple', 'Orange'])
    expect(form.errors.value).toEqual({ 'fruits.2.name': 'Invalid fruit' })

    form.reorderListItem('fruits', { from: 2, to: 0 })
    expect(form.values.value.fruits.map((item) => item.name)).toEqual(['Orange', 'Banana', 'Apple'])

    form.setFieldValue('fruits.0.name', 'Pear')
    expect(form.isDirty()).toBe(true)
    form.resetDirty()
    expect(form.isDirty()).toBe(false)

    form.setFieldValue('fruits.0.name', 'Plum')
    expect(form.isTouched()).toBe(true)
    form.resetTouched()
    expect(form.isTouched()).toBe(false)
  })
})

describe('@mantine-vue/form unsafe paths', () => {
  it.each(['__proto__.polluted', 'constructor.prototype.polluted', 'a.__proto__.polluted'])(
    'does not write or read %s',
    (path) => {
      const values = { a: {} }

      expect(setPath(path, true, values)).toBe(values)
      expect(getPath(path, values)).toBeUndefined()
      expect(({} as any).polluted).toBeUndefined()
    },
  )
})

describe('@mantine-vue/form set-path inherited fields', () => {
  it('does not write through an inherited property', () => {
    const values = { meta: {} as Record<string, any> }
    const result = setPath('meta.toString.label', 'updated', values)

    expect(result).toStrictEqual({ meta: { toString: { label: 'updated' } } })
    expect((Object.prototype.toString as any).label).toBeUndefined()
  })

  it('can add a leaf under an own field that shadows an inherited name', () => {
    const values = { meta: { toString: {} } }

    expect(setPath('meta.toString.label', 'updated', values)).toStrictEqual({
      meta: { toString: { label: 'updated' } },
    })
    expect(values.meta.toString).toStrictEqual({})
  })

  it.each([null, 0, 'text'])('ignores a path through a non-object value (%p)', (meta) => {
    expect(setPath('meta.label', 'updated', { meta })).toStrictEqual({ meta })
  })
})

describe('@mantine-vue/form 9.8.x fixes', () => {
  it.each(['g', 'y', 'gy'])('matches validates repeatedly with the %s flag', (flags) => {
    const regexp = new RegExp('^\\d+$', flags)
    regexp.lastIndex = 2
    const validator = matches(regexp, 'error')

    expect(validator('123')).toBe(null)
    expect(validator('123')).toBe(null)
    expect(validator('123')).toBe(null)
    expect(regexp.lastIndex).toBe(2)
  })

  it('matches preserves sticky matching behavior', () => {
    const validator = matches(/\d+/y, 'error')
    expect(validator('a123')).toBe('error')
    expect(validator('123a')).toBe(null)
    expect(validator('123a')).toBe(null)
  })

  it.each([NaN, Infinity, -Infinity])('isInRange rejects non-finite value %s', (value) => {
    expect(isInRange({ min: 1, max: 5 }, 'error')(value)).toBe('error')
    expect(isInRange({ min: 1 }, 'error')(value)).toBe('error')
    expect(isInRange({ max: 5 }, 'error')(value)).toBe('error')
    expect(isInRange({}, 'error')(value)).toBe('error')
    expect(isInRange({})(value)).toBe(true)
  })

  it('runs each list root rule once', () => {
    const rootRule = vi.fn(() => 'list error')
    const nestedRootRule = vi.fn(() => null)
    const itemRule = vi.fn(() => 'item error')
    const form = useForm({
      initialValues: { questions: [{ options: [{ text: '' }] }, { options: [] as any[] }] },
      validate: {
        questions: {
          [formRootRule]: rootRule,
          options: { [formRootRule]: nestedRootRule, text: itemRule },
        },
      } as any,
    })

    form.validate()

    expect(rootRule).toHaveBeenCalledTimes(1)
    expect(nestedRootRule).toHaveBeenCalledTimes(2)
    expect(itemRule).toHaveBeenCalledTimes(1)
    expect(form.errors.value).toStrictEqual({
      questions: 'list error',
      'questions.0.options.0.text': 'item error',
    })
  })

  it('keeps errors with their records when reordering list items', () => {
    const form = useForm({
      initialValues: { rows: ['a', 'b', 'c', 'd'] },
      initialErrors: { 'rows.0': 'a error', 'rows.2': 'c error', other: 'other error' },
    })

    form.reorderListItem('rows', { from: 0, to: 3 })
    expect(form.errors.value).toStrictEqual({
      'rows.3': 'a error',
      'rows.1': 'c error',
      other: 'other error',
    })
  })

  it('keeps list changes dirty when an unrelated field is restored', () => {
    const form = useForm({ initialValues: { rows: [1, 2], name: 'x' } })

    form.insertListItem('rows', 3)
    form.setFieldValue('name', 'changed')
    form.setFieldValue('name', 'x')
    expect(form.isDirty()).toBe(true)
    form.removeListItem('rows', 2)
    expect(form.isDirty()).toBe(false)

    form.removeListItem('rows', 0)
    expect(form.isDirty()).toBe(true)
    form.insertListItem('rows', 1, 0)
    expect(form.isDirty()).toBe(false)

    form.reorderListItem('rows', { from: 0, to: 1 })
    expect(form.isDirty()).toBe(true)
    form.reorderListItem('rows', { from: 1, to: 0 })
    expect(form.isDirty()).toBe(false)
  })

  it('recalculates list dirty state when individual rows are restored', () => {
    const rows = [{ name: 'one' }, { name: 'two' }]
    const form = useForm({ initialValues: { rows, name: 'x' } })

    form.setFieldValue('name', 'x')
    form.replaceListItem('rows', 0, { name: 'changed' })
    form.replaceListItem('rows', 1, { name: 'changed' })
    expect(form.isDirty()).toBe(true)
    form.setFieldValue('rows.0', rows[0])
    expect(form.isDirty('rows')).toBe(true)
    form.setFieldValue('rows.1.name', 'two')
    expect(form.isDirty('rows')).toBe(false)
    expect(form.isDirty()).toBe(false)

    form.replaceListItem('rows', 0, { name: 'changed' })
    form.resetField('rows.0')
    expect(form.isDirty()).toBe(false)
  })
})
