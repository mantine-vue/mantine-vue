import { describe, expect, it, vi } from 'vitest'
import {
  formRootRule,
  getPath,
  isEmail,
  isInRange,
  isNotEmpty,
  isNotEmptyHtml,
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

  describe.each(['controlled', 'uncontrolled'] as const)('dirty state (%s)', (mode) => {
    it('honors explicit dirty flags for nested fields and list items', () => {
      const form = useForm<any>({
        mode,
        initialValues: { user: { name: 'A' }, rows: [{ id: 1 }] },
        initialDirty: { 'user.name': true },
      })
      expect(form.isDirty('user.name')).toBe(true)
      form.setFieldValue('user.name', 'B')
      form.setDirty({ 'user.name': false, 'rows.0.id': true })
      expect(form.isDirty('user.name')).toBe(false)
      expect(form.isDirty('rows.0.id')).toBe(true)
      form.setFieldValue('rows', [{ id: 1 }])
      expect(form.isDirty('rows.0.id')).toBe(false)
    })

    it.each(['setInitialValues', 'initialize'] as const)(
      'checks edited fields against the new snapshot after %s',
      (method) => {
        const form = useForm({ mode, initialValues: { user: { name: 'A' } } })
        form.setFieldValue('user.name', 'B')
        expect(form.isDirty('user.name')).toBe(true)
        form[method]({ user: { name: 'B' } })
        expect(form.isDirty('user.name')).toBe(false)
        expect(form.isDirty()).toBe(false)
      },
    )

    it('tracks a replacement file after loading and clearing an image', () => {
      const options = { type: 'image/svg+xml', lastModified: 1 }
      const image = new File(['first'], 'image.svg', options)
      const replacement = new File(['other'], 'image.svg', options)
      const form = useForm<{ image: File | null }>({ mode, initialValues: { image: null } })

      form.setValues({ image })
      form.resetDirty({ image })
      expect(form.isDirty()).toBe(false)
      expect(form.getValues().image).toBe(image)

      form.setFieldValue('image', null)
      expect(form.isDirty()).toBe(true)
      form.setFieldValue('image', replacement)
      expect(form.isDirty('image')).toBe(true)
      expect(form.isDirty()).toBe(true)
      form.setFieldValue('image', image)
      expect(form.isDirty()).toBe(false)
    })

    it('compares blobs consistently after setValues and snapshot changes', () => {
      const image = new Blob(['first'], { type: 'image/png' })
      const replacement = new Blob(['other'], { type: 'image/png' })
      const form = useForm({ mode, initialValues: { image } })

      form.setValues({ image: replacement })
      expect(form.isDirty('image')).toBe(true)
      expect(form.isDirty()).toBe(true)
      form.setInitialValues({ image: replacement })
      expect(form.isDirty()).toBe(false)
      form.setInitialValues({ image })
      expect(form.isDirty()).toBe(true)
      form.resetDirty()
      expect(form.isDirty()).toBe(false)
    })

    it('tracks changed files in nested arrays with and without cached dirty flags', () => {
      const original = new File(['old'], 'file.txt')
      const replacement = new File(['new'], 'file.txt')
      const form = useForm({ mode, initialValues: { upload: { files: [original] } } })

      form.setFieldValue('upload.files', [replacement])
      expect(form.isDirty('upload')).toBe(true)
      expect(form.isDirty('upload.files')).toBe(true)
      expect(form.isDirty('upload.files.0')).toBe(true)
      expect(form.isDirty()).toBe(true)
      form.setDirty({})
      expect(form.isDirty()).toBe(true)
      form.setFieldValue('upload.files', [original])
      expect(form.isDirty()).toBe(false)
    })

    it('retains explicit overrides but refreshes calculated fields after a functional update', () => {
      const form = useForm({ mode, initialValues: { user: { name: 'A' }, flag: true, count: 1 } })

      form.setFieldValue('user.name', 'B')
      form.setDirty((prev) => ({ ...prev, flag: false }))
      form.setInitialValues({ user: { name: 'B' }, flag: false, count: 1 })
      expect(form.isDirty('flag')).toBe(false)
      expect(form.isDirty('user.name')).toBe(false)
      expect(form.isDirty()).toBe(false)
      form.setInitialValues({ user: { name: 'B' }, flag: false, count: 2 })
      expect(form.isDirty('count')).toBe(true)
      expect(form.isDirty()).toBe(true)
    })

    it('treats clearing an optional field as restoring its missing initial value', () => {
      const form = useForm<{ opt?: string }>({ mode, initialValues: {} })
      form.setFieldValue('opt', 'a')
      form.setFieldValue('opt', undefined)
      expect(form.isDirty()).toBe(false)
    })

    it('keeps dates in values and compares them by time', () => {
      const form = useForm({ mode, initialValues: { date: new Date(2024, 0, 1), name: '' } })
      form.setFieldValue('name', 'a')
      expect(form.getValues().date).toEqual(new Date(2024, 0, 1))
      form.setFieldValue('date', new Date(2025, 0, 1))
      expect(form.isDirty('date')).toBe(true)
      form.setFieldValue('date', new Date(2024, 0, 1))
      expect(form.isDirty('date')).toBe(false)
    })
  })

  describe('list items state', () => {
    const items = () => ({ a: [{ b: 1 }, { b: 2 }, { b: 3 }] })

    it('keeps touched state with its list item when an item is removed', () => {
      const form = useForm({ initialValues: items() })
      form.getInputProps('a.2.b').onFocus()
      form.removeListItem('a', 0)
      expect(form.getTouched()).toStrictEqual({ 'a.1.b': true })
      expect(form.isTouched('a.1.b')).toBe(true)
      expect(form.isTouched('a.2.b')).toBe(false)
    })

    it('clears touched state of the removed list item', () => {
      const form = useForm({ initialValues: items() })
      form.getInputProps('a.0.b').onFocus()
      form.removeListItem('a', 0)
      expect(form.getTouched()).toStrictEqual({})
      expect(form.isTouched('a')).toBe(false)
    })

    it('keeps touched state with its list item when an item is inserted', () => {
      const form = useForm({ initialValues: items() })
      form.getInputProps('a.0.b').onFocus()
      form.insertListItem('a', { b: 4 })
      expect(form.getTouched()).toStrictEqual({ 'a.0.b': true })
      form.insertListItem('a', { b: 0 }, 0)
      expect(form.getTouched()).toStrictEqual({ 'a.1.b': true })
    })

    it('keeps errors and touched state when inserting at a negative index', () => {
      const form = useForm({ initialValues: { a: ['x', 'y', 'z'] } })
      form.setTouched({ 'a.0': true, 'a.2': true })
      form.setErrors({ 'a.2': 'error' })
      form.insertListItem('a', 'new', -1)
      expect(form.getValues().a).toEqual(['x', 'y', 'new', 'z'])
      expect(form.getTouched()).toStrictEqual({ 'a.0': true, 'a.3': true })
      expect(form.errors.value).toStrictEqual({ 'a.3': 'error' })
    })

    it('keeps touched state on the last item when moving past the end of a list', () => {
      const form = useForm({ initialValues: { a: ['x', 'y', 'z'] } })
      form.getInputProps('a.0').onFocus()
      form.reorderListItem('a', { from: 0, to: 3 })
      expect(form.getValues().a).toEqual(['y', 'z', 'x'])
      expect(form.getTouched()).toStrictEqual({ 'a.2': true })
    })

    it('ignores changes of missing list items', () => {
      const form = useForm({ initialValues: { a: ['x', 'y'] } })
      form.getInputProps('a.0').onFocus()
      form.setErrors({ 'a.1': 'error' })
      form.reorderListItem('a', { from: 2, to: 0 })
      form.removeListItem('a', -1)
      form.removeListItem('a', 2)
      expect(form.getValues().a).toEqual(['x', 'y'])
      expect(form.getTouched()).toStrictEqual({ 'a.0': true })
      expect(form.errors.value).toStrictEqual({ 'a.1': 'error' })
    })

    it('moves touched state only inside the changed nested list', () => {
      const form = useForm({
        initialValues: {
          a: [{ b: [{ c: 1 }, { c: 2 }] }, { b: [{ c: 3 }, { c: 4 }] }],
          d: 'value',
        },
      })
      form.getInputProps('a.0.b.1.c').onFocus()
      form.getInputProps('a.1.b.1.c').onFocus()
      form.getInputProps('d').onFocus()
      form.removeListItem('a.1.b', 0)
      expect(form.getTouched()).toStrictEqual({ 'a.0.b.1.c': true, 'a.1.b.0.c': true, d: true })
    })
  })

  describe('submitting', () => {
    it('is active until all submissions are finished', async () => {
      const form = useForm({ initialValues: { name: '' } })
      const resolvers: Array<() => void> = []
      const submit = form.onSubmit(() => new Promise<void>((resolve) => resolvers.push(resolve)))

      submit()
      submit()
      expect(form.submitting.value).toBe(true)
      resolvers[0]()
      await Promise.resolve().then(() => null)
      expect(form.submitting.value).toBe(true)
      resolvers[1]()
      await vi.waitFor(() => expect(form.submitting.value).toBe(false))
    })

    it('is cleared on reset and is not changed by the abandoned submission', async () => {
      const form = useForm({ initialValues: { name: '' } })
      let resolve!: () => void
      form.onSubmit(() => new Promise<void>((done) => (resolve = done)))()
      form.reset()
      expect(form.submitting.value).toBe(false)

      form.setSubmitting(true)
      resolve()
      await new Promise((done) => setTimeout(done))
      expect(form.submitting.value).toBe(true)
    })

    it('is cleared when validation fails or the handler throws', () => {
      const failed = useForm({ initialValues: { name: '' }, validate: { name: isNotEmpty() } })
      failed.onSubmit(() => null)()
      expect(failed.submitting.value).toBe(false)

      const thrown = useForm({ initialValues: { name: '' } })
      const submit = thrown.onSubmit(() => {
        throw new Error('failed')
      })
      expect(() => submit()).toThrow('failed')
      expect(thrown.submitting.value).toBe(false)
    })
  })

  describe('isNotEmptyHtml', () => {
    it.each(['&nbsp;&nbsp;', '&NonBreakingSpace;', '&#160;', '&#0160;', '&#xA0;', '&#X00a0;'])(
      'treats %s as whitespace in rich text',
      (space) => {
        const validator = isNotEmptyHtml('Required')
        expect(validator(`<p>${space} <strong>${space}</strong></p>`)).toBe('Required')
        expect(validator(`<p>${space}text${space}</p>`)).toBe(null)
      },
    )

    it.each(['&NBSP;', '&amp;nbsp;', '&nb<b>sp;</b>', '&#1600;', '&#xA01;'])(
      'preserves visible content in %s',
      (text) => {
        expect(isNotEmptyHtml()(`<p>${text}</p>`)).toBe(null)
      },
    )

    it('returns error if value is not a string', () => {
      expect(isNotEmptyHtml('Required')(undefined as any)).toBe('Required')
      expect(isNotEmptyHtml('Required')(null as any)).toBe('Required')
    })
  })
})
