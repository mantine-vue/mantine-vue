import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import {
  fireEvent,
  getByRole,
  getByText,
  inputDefaultProps,
  inputStylesApiSelectors,
  queryAllByRole,
  queryAllByText,
  render,
  tests,
  waitFor,
} from '@mantine-vue-tests/core'
import { Modal } from '../Modal'
import { Mention } from './Mention'
import { Mentions } from './Mentions'

const users = [
  { id: 'walter', display: 'Walter White' },
  { id: 'jesse', display: 'Jesse Pinkman' },
]

const defaultMention = () => h(Mention, { trigger: '@', data: users, withTrigger: true })

const defaultProps = {
  ...inputDefaultProps,
  defaultValue: 'Hi @[Walter White](walter)',
}

/** Renders `Mentions` with `props` and the given default slot. */
const mentions = (props: Record<string, any>, children: () => any = defaultMention) =>
  h(Mentions, props, children)

/** Renders `Mentions` with a single `@` mention source. */
const withUsers = (
  props: Record<string, any>,
  mention: Record<string, any> = {},
  data: any = users,
) => mentions(props, () => h(Mention, { trigger: '@', data, ...mention }))

/** Let jsdom deliver the selection events queued by setSelectionRange before the next action. */
async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

async function renderWithAct(ui: () => any) {
  const result = render(ui)
  await flush()
  return result
}

function getTextarea(container: ParentNode) {
  return container.querySelector('textarea') as HTMLTextAreaElement
}

async function setCaret(
  textarea: HTMLTextAreaElement | HTMLInputElement,
  start: number,
  end = start,
) {
  textarea.setSelectionRange(start, end)
  textarea.dispatchEvent(new Event('select', { bubbles: true }))
  await flush()
}

function createClipboard(initial: Record<string, string> = {}) {
  const store: Record<string, string> = { ...initial }
  return {
    store,
    getData: (type: string) => store[type] ?? '',
    setData: (type: string, value: string) => {
      store[type] = value
    },
  }
}

/** Dispatches a clipboard event with the given `clipboardData`; returns it to read `defaultPrevented`. */
async function clipboardEvent(
  element: Element,
  type: 'copy' | 'cut' | 'paste',
  clipboardData: ReturnType<typeof createClipboard>,
) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: clipboardData })
  element.dispatchEvent(event)
  await flush()
  return event
}

function getHighlighter(container: ParentNode) {
  return container.querySelector('.mantine-Mentions-highlighter') as HTMLElement
}

function getGhost(container: ParentNode) {
  return container.querySelector('.mantine-Mentions-inlineSuggestion')
}

/** Sets the value and caret and fires `input`. */
async function typeInto(
  textarea: HTMLTextAreaElement | HTMLInputElement,
  value: string,
  caret = value.length,
  inputType?: string,
) {
  textarea.value = value
  textarea.setSelectionRange(caret, caret)
  textarea.dispatchEvent(
    inputType
      ? new InputEvent('input', { bubbles: true, inputType })
      : new Event('input', { bubbles: true }),
  )
  await flush()
}

/** Fires `keydown`; returns `false` when it was prevented. */
async function keyDown(element: Element, init: KeyboardEventInit & { keyCode?: number }) {
  const { keyCode, ...rest } = init
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...rest })
  if (keyCode !== undefined) {
    Object.defineProperty(event, 'keyCode', { value: keyCode })
  }
  const notPrevented = element.dispatchEvent(event)
  await flush()
  return notPrevented
}

async function mouseDown(element: Element, init: MouseEventInit = {}) {
  const notPrevented = element.dispatchEvent(
    new MouseEvent('mousedown', { bubbles: true, cancelable: true, ...init }),
  )
  await flush()
  return notPrevented
}

/** Waits for an element with the given text. */
async function findByText(text: string) {
  await waitFor(() => expect(queryAllByText(text).length).toBeGreaterThan(0))
  return getByText(text)
}

const lastPayload = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.at(-1)?.[0]

describe('@mantine-vue/core/Mentions', () => {
  afterEach(async () => {
    await flush()
  })

  tests.itSupportsSystemProps({
    component: Mentions,
    props: defaultProps,
    slots: { default: defaultMention },
    displayName: 'Mentions',
    stylesApiSelectors: [...inputStylesApiSelectors, 'field', 'highlighter', 'highlight'],
  })

  tests.itSupportsInputProps({
    component: Mentions,
    props: defaultProps,
    slots: { default: defaultMention },
    selector: 'textarea',
  })

  it('renders the label and the plain text of the markup value', async () => {
    const { container } = await renderWithAct(() => mentions(defaultProps))
    expect(getByText('test-label')).toBeTruthy()
    expect(getTextarea(container).value).toBe('Hi @Walter White')
    expect(getByText('@Walter White')).toBeTruthy()
  })

  it('hides the trigger in the displayed text by default', async () => {
    const { container } = await renderWithAct(() =>
      withUsers({ defaultValue: 'Hi @[Walter White](walter)' }),
    )
    expect(getTextarea(container).value).toBe('Hi Walter White')
    expect(getByText('Walter White')).toBeTruthy()
  })

  it('renders custom mention content with renderMention', async () => {
    const { container } = await renderWithAct(() =>
      withUsers({
        defaultValue: 'Hi @[Walter White](walter)',
        renderMention: ({ id, display }: any) =>
          h('a', { 'data-testid': 'custom-mention', href: `/u/${id}` }, display),
      }),
    )
    const custom = container.querySelector('[data-testid="custom-mention"]')!
    expect(custom.textContent).toBe('Walter White')
    expect(custom.getAttribute('href')).toBe('/u/walter')
    expect(container.querySelector('[data-interactive]')).not.toBe(null)
  })

  it('renders a disabled control', async () => {
    const { container } = await renderWithAct(() => mentions({ ...defaultProps, disabled: true }))
    expect(getTextarea(container).disabled).toBe(true)
  })

  it('renders a read-only control in static mode', async () => {
    const { container } = await renderWithAct(() => mentions({ ...defaultProps, mode: 'static' }))
    expect(getTextarea(container).hasAttribute('readonly')).toBe(true)
  })

  it('keeps highlighter keys unique and mirrors the textarea value', async () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = await renderWithAct(() =>
      withUsers({ defaultValue: 'a @[X](x) b @[Y](y) c' }),
    )
    const textarea = getTextarea(container)
    await typeInto(textarea, 'za X b Y c', 1)
    const keyErrors = spy.mock.calls.filter((call) => String(call[0]).includes('Duplicate keys'))
    spy.mockRestore()
    expect(keyErrors).toHaveLength(0)
    expect(getHighlighter(container).textContent).toBe(textarea.value)
  })

  describe('line breaks', () => {
    it('normalizes CRLF line breaks so mentions survive the first edit', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: 'a\r\n@[Walter White](walter)', onChange }),
      )
      const textarea = getTextarea(container)
      expect(textarea.value).toBe('a\nWalter White')
      await setCaret(textarea, 14)
      await typeInto(textarea, 'a\nWalter Whitex', 15)
      const payload = lastPayload(onChange)
      expect(payload.value).toBe('a\n@[Walter White](walter)x')
      expect(payload.mentions).toHaveLength(1)
    })

    it('normalizes CRLF in a controlled value', async () => {
      const { container } = await renderWithAct(() =>
        withUsers({ modelValue: 'a\r\n@[Walter White](walter)', onChange: () => {} }),
      )
      expect(getTextarea(container).value).toBe('a\nWalter White')
      expect(getHighlighter(container).textContent).toBe('a\nWalter White')
    })

    it('replaces newlines of the default value with spaces in single-line mode', async () => {
      const { container } = await renderWithAct(() =>
        withUsers({ singleLine: true, defaultValue: 'a\r\nb\n@[Walter White](walter)', name: 'f' }),
      )
      const hidden = container.querySelector('input[type="hidden"]') as HTMLInputElement
      expect(hidden.value).toBe('a b @[Walter White](walter)')
      expect(getHighlighter(container).textContent).toBe('a b Walter White')
    })
  })

  describe('props routing and Styles API', () => {
    it('forwards native form props to the underlying control', async () => {
      const { container } = await renderWithAct(() =>
        mentions({ ...defaultProps, maxLength: 200, autocomplete: 'off' }),
      )
      const textarea = getTextarea(container)
      expect(textarea.getAttribute('maxlength')).toBe('200')
      expect(textarea.getAttribute('autocomplete')).toBe('off')
    })

    it('routes non-wrapper props to the control', async () => {
      const { container } = await renderWithAct(() =>
        mentions({
          ...defaultProps,
          'data-testid': 'mentions-control',
          'aria-describedby': 'custom-description',
          tabindex: 0,
        }),
      )
      const textarea = getTextarea(container)
      expect(textarea.getAttribute('data-testid')).toBe('mentions-control')
      expect(textarea.getAttribute('aria-describedby')).toBe('custom-description')
      expect(textarea.getAttribute('tabindex')).toBe('0')
    })

    it('renders the loader for loading and does not forward it to the control', async () => {
      const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { container } = await renderWithAct(() => mentions({ ...defaultProps, loading: true }))
      const warnings = spy.mock.calls.filter((call) => String(call[0]).includes('[Vue warn]'))
      spy.mockRestore()
      expect(container.querySelector('.mantine-Loader-root')).not.toBe(null)
      expect(getTextarea(container).hasAttribute('loading')).toBe(false)
      expect(getTextarea(container).hasAttribute('loadingposition')).toBe(false)
      expect(warnings).toHaveLength(0)
    })

    it('applies the field selector to the control and the input selector to the wrapper', async () => {
      const { container } = await renderWithAct(() =>
        mentions({ ...defaultProps, classNames: { input: 'w', field: 'f' } }),
      )
      const textarea = getTextarea(container)
      expect(textarea.classList.contains('f')).toBe(true)
      expect(textarea.classList.contains('w')).toBe(false)
      const wrapper = container.querySelector('.w') as HTMLElement
      expect(wrapper).not.toBe(null)
      expect(wrapper.tagName).toBe('DIV')
      expect(wrapper.classList.contains('f')).toBe(false)
    })

    it('applies vars to the highlight selector', async () => {
      const { container } = await renderWithAct(() =>
        mentions({
          ...defaultProps,
          vars: () => ({ highlight: { '--mentions-highlight-color': 'red' } }),
        }),
      )
      const highlight = container.querySelector('.mantine-Mentions-highlight') as HTMLElement
      expect(highlight.style.getPropertyValue('--mentions-highlight-color')).toBe('red')
    })

    it('sets the multiline input padding on the wrapper', async () => {
      const { container } = await renderWithAct(() => mentions(defaultProps))
      const wrapper = container.querySelector('.mantine-Mentions-wrapper') as HTMLElement
      expect(wrapper.style.getPropertyValue('--input-padding-y')).not.toBe('')
    })
  })

  describe('name and hidden input', () => {
    it('submits the markup value through a hidden input when name is set', async () => {
      const { container } = await renderWithAct(() =>
        mentions({ ...defaultProps, name: 'comment', form: 'f1' }),
      )
      const hidden = container.querySelector('input[type="hidden"]') as HTMLInputElement
      expect(hidden.getAttribute('name')).toBe('comment')
      expect(hidden.getAttribute('form')).toBe('f1')
      expect(hidden.value).toBe('Hi @[Walter White](walter)')
      expect(getTextarea(container).hasAttribute('name')).toBe(false)
    })

    it('disables the hidden name input when the field is disabled', async () => {
      const { container } = await renderWithAct(() =>
        mentions({ ...defaultProps, name: 'comment', disabled: true }),
      )
      expect((container.querySelector('input[type="hidden"]') as HTMLInputElement).disabled).toBe(
        true,
      )
    })
  })

  describe('suggestions', () => {
    it('opens the dropdown with filtered suggestions and inserts a mention', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: '', onChange }))

      await typeInto(getTextarea(container), '@jes')

      const option = await findByText('Jesse Pinkman')
      expect(queryAllByText('Walter White')).toHaveLength(0)

      await fireEvent.click(option)

      await waitFor(() => {
        const last = lastPayload(onChange)
        expect(last?.value).toBe('@[Jesse Pinkman](jesse)')
        expect(last?.reason.type).toBe('mention-add')
        expect(last?.mentionId).toBe('jesse')
      })
    })

    it('matches items by id as well as display', async () => {
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: '' }, {}, [
          { id: 'heisenberg', display: 'Walter White' },
          { id: 'jesse', display: 'Jesse Pinkman' },
        ]),
      )
      await typeInto(getTextarea(container), '@heisen')
      expect(await findByText('Walter White')).toBeTruthy()
      expect(queryAllByText('Jesse Pinkman')).toHaveLength(0)
    })

    it('allows whitespace in the query with allowSpaceInQuery', async () => {
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: '' }, { allowSpaceInQuery: true }, [
          { id: 'walter', display: 'Walter White' },
        ]),
      )
      await typeInto(getTextarea(container), '@Walter Wh')
      expect(await findByText('Walter White')).toBeTruthy()
    })

    it('matches accents-insensitively with ignoreAccents', async () => {
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: '' }, { ignoreAccents: true }, [{ id: 'jose', display: 'José' }]),
      )
      await typeInto(getTextarea(container), '@jose')
      expect(await findByText('José')).toBeTruthy()
    })

    it('does not open the dropdown in static mode', async () => {
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: '', mode: 'static' }),
      )

      await typeInto(getTextarea(container), '@jes')
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(queryAllByText('Jesse Pinkman')).toHaveLength(0)
    })

    it('keeps the highlighted option when the parent re-renders', async () => {
      const count = ref(0)
      const { container } = await renderWithAct(() =>
        h('div', [
          h(
            'button',
            { type: 'button', onClick: () => (count.value += 1) },
            `rerender ${count.value}`,
          ),
          withUsers({ defaultValue: '' }, {}, [...users]),
        ]),
      )
      const textarea = getTextarea(container)
      await typeInto(textarea, '@')
      await findByText('Jesse Pinkman')
      await waitFor(() => expect(textarea.hasAttribute('aria-activedescendant')).toBe(true))
      const first = textarea.getAttribute('aria-activedescendant')
      await keyDown(textarea, { key: 'ArrowDown' })
      const second = textarea.getAttribute('aria-activedescendant')
      expect(second).not.toBe(first)
      await fireEvent.click(getByRole('button', { name: /rerender/ }))
      await flush()
      expect(textarea.getAttribute('aria-activedescendant')).toBe(second)
    })

    it('highlights the first option again after a same-query async refetch', async () => {
      const count = ref(0)
      const { container } = await renderWithAct(() =>
        h('div', [
          h(
            'button',
            { type: 'button', onClick: () => (count.value += 1) },
            `rerender ${count.value}`,
          ),
          withUsers({ defaultValue: '' }, { maxSuggestions: 10 + count.value }, async () =>
            users.map((user) => ({ ...user })),
          ),
        ]),
      )
      const textarea = getTextarea(container)
      await typeInto(textarea, '@')
      await waitFor(() => expect(document.querySelector('[data-combobox-selected]')).not.toBe(null))

      await fireEvent.click(getByRole('button', { name: /rerender/ }))
      await flush()
      await waitFor(() => {
        const selected = document.querySelector('[data-combobox-selected]')
        expect(selected).not.toBe(null)
        expect(textarea.getAttribute('aria-activedescendant')).toBe(selected!.id)
      })
    })

    it('closes the dropdown after an option is picked across an earlier trigger', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers(
          { defaultValue: '', onChange, nothingFoundMessage: 'Nothing found' },
          { allowSpaceInQuery: true },
        ),
      )
      const textarea = getTextarea(container)
      await typeInto(textarea, '@zz @jes')
      await fireEvent.click(await findByText('Jesse Pinkman'))
      await flush()
      expect(lastPayload(onChange).value).toBe('@zz @[Jesse Pinkman](jesse)')
      expect(textarea.value).toBe('@zz Jesse Pinkman')
      expect(queryAllByText('Nothing found')).toHaveLength(0)
      expect(queryAllByRole('listbox')).toHaveLength(0)

      document.dispatchEvent(new Event('selectionchange'))
      await flush()
      textarea.dispatchEvent(new Event('select', { bubbles: true }))
      await flush()
      expect(queryAllByText('Nothing found')).toHaveLength(0)
      expect(queryAllByRole('listbox')).toHaveLength(0)
    })

    it('resets the highlight when the trigger is swapped between sources with the same ids', async () => {
      const people = [
        { id: '1', display: 'Alpha' },
        { id: '2', display: 'Beta' },
      ]
      const tags = [
        { id: '1', display: 'Gamma' },
        { id: '2', display: 'Delta' },
      ]
      const { container } = await renderWithAct(() =>
        mentions({ defaultValue: '' }, () => [
          h(Mention, { trigger: '@', data: people }),
          h(Mention, { trigger: '#', data: tags }),
        ]),
      )
      const textarea = getTextarea(container)
      await typeInto(textarea, '@')
      await findByText('Alpha')
      await waitFor(() => expect(textarea.hasAttribute('aria-activedescendant')).toBe(true))
      await keyDown(textarea, { key: 'ArrowDown' })
      expect(getByRole('option', { name: 'Beta' }).hasAttribute('data-combobox-selected')).toBe(
        true,
      )

      await setCaret(textarea, 0, 1)
      await typeInto(textarea, '#')
      await findByText('Gamma')
      await waitFor(() =>
        expect(getByRole('option', { name: 'Gamma' }).hasAttribute('data-combobox-selected')).toBe(
          true,
        ),
      )
      expect(getByRole('option', { name: 'Delta' }).hasAttribute('data-combobox-selected')).toBe(
        false,
      )
    })

    it('does not accept an option with Shift+Tab', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: '', onChange }))
      const textarea = getTextarea(container)
      await typeInto(textarea, '@')
      await findByText('Jesse Pinkman')
      expect(await keyDown(textarea, { key: 'Tab', code: 'Tab', shiftKey: true })).toBe(true)
      expect(onChange.mock.calls.some((call) => call[0].reason.type === 'mention-add')).toBe(false)
    })

    it('does not append a second space when one follows the insertion point', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: ' there', onChange }, { appendSpaceOnAdd: true }),
      )
      const textarea = getTextarea(container)
      await setCaret(textarea, 0)
      await typeInto(textarea, '@wal there', 4)
      await fireEvent.click(await findByText('Walter White'))
      expect(lastPayload(onChange).value).toBe('@[Walter White](walter) there')
      expect(textarea.selectionStart).toBe(13)
    })

    it('supports loadingMessage and errorMessage', async () => {
      let reject: (error: unknown) => void = () => {}
      const data = vi.fn(
        () =>
          new Promise<any[]>((_resolve, r) => {
            reject = r
          }),
      )
      const { container } = await renderWithAct(() =>
        withUsers(
          { defaultValue: '', loadingMessage: 'Searching', errorMessage: 'Oops' },
          {},
          data,
        ),
      )
      await typeInto(getTextarea(container), '@w')
      expect(await findByText('Searching')).toBeTruthy()
      await waitFor(() => expect(data).toHaveBeenCalled())
      reject(new Error('fail'))
      await flush()
      expect(await findByText('Oops')).toBeTruthy()
    })
  })

  describe('change payload and reasons', () => {
    it('fires onChange with the rich payload on plain-text input', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: '@[Walter White](walter)', onChange }, { withTrigger: true }),
      )

      await typeInto(getTextarea(container), '@Walter White!', 14)

      const payload = lastPayload(onChange)
      expect(payload.value).toBe('@[Walter White](walter)!')
      expect(payload.plainTextValue).toBe('@Walter White!')
      expect(payload.idValue).toBe('@walter!')
      expect(payload.mentions).toHaveLength(1)
      expect(payload.mentions[0].id).toBe('walter')
    })

    it('removes the whole mention when part of it is deleted', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: 'Hi @[Walter White](walter)', onChange }, { withTrigger: true }),
      )

      await typeInto(getTextarea(container), 'Hi @Walter Whit', 15)

      const payload = lastPayload(onChange)
      expect(payload.value).toBe('Hi ')
      expect(payload.reason.type).toBe('mention-remove')
    })

    it('emits undo and redo change reasons', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: 'Hi', onChange }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 2)
      await typeInto(textarea, 'Hi!', 3)
      await keyDown(textarea, { key: 'z', ctrlKey: true })
      expect(lastPayload(onChange).reason.type).toBe('undo')
      await keyDown(textarea, { key: 'y', ctrlKey: true })
      expect(lastPayload(onChange).reason.type).toBe('redo')
    })

    it('classifies the change reason from the native input type', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: 'Hi', onChange }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 2)
      await typeInto(textarea, 'Hi there', 8, 'insertFromPaste')
      expect(lastPayload(onChange).reason.type).toBe('paste')
      await setCaret(textarea, 2, 8)
      await typeInto(textarea, 'Hi', 2, 'deleteByCut')
      expect(lastPayload(onChange).reason.type).toBe('cut')
      await setCaret(textarea, 2)
      await typeInto(textarea, 'Hi!', 3, 'insertFromDrop')
      expect(lastPayload(onChange).reason.type).toBe('insert-text')
    })

    it('classifies native history input types as undo and redo', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: 'Hi', onChange }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 2)
      await typeInto(textarea, 'H', 1, 'historyUndo')
      expect(lastPayload(onChange).reason.type).toBe('undo')
      await typeInto(textarea, 'Hi', 2, 'historyRedo')
      expect(lastPayload(onChange).reason.type).toBe('redo')
    })
  })

  describe('undo history', () => {
    it('restores the value with Ctrl+Z / Ctrl+Shift+Z after a mention is removed', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: 'Hi @[Walter White](walter)', onChange }, { withTrigger: true }),
      )
      const textarea = getTextarea(container)

      await typeInto(textarea, 'Hi @Walter Whit', 15)
      expect(lastPayload(onChange).value).toBe('Hi ')

      await keyDown(textarea, { key: 'z', ctrlKey: true })
      expect(lastPayload(onChange).value).toBe('Hi @[Walter White](walter)')

      await keyDown(textarea, { key: 'z', ctrlKey: true, shiftKey: true })
      expect(lastPayload(onChange).value).toBe('Hi ')
    })

    it('records external controlled value changes in the undo history', async () => {
      const onChange = vi.fn()
      const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1000)
      const value = ref('')

      const { container } = await renderWithAct(() =>
        h('div', [
          h(
            'button',
            { type: 'button', onClick: () => (value.value = 'Reply to @[Walter White](walter) ') },
            'set',
          ),
          withUsers({
            modelValue: value.value,
            onChange: (payload: any) => {
              onChange(payload)
              value.value = payload.value
            },
          }),
        ]),
      )
      const textarea = getTextarea(container)
      await typeInto(textarea, 'hello', 5)
      await fireEvent.click(getByText('set'))
      await flush()
      nowSpy.mockReturnValue(1500)
      await setCaret(textarea, 22)
      await typeInto(textarea, 'Reply to Walter White x', 23)
      expect(lastPayload(onChange).value).toBe('Reply to @[Walter White](walter) x')
      await keyDown(textarea, { key: 'z', ctrlKey: true })
      expect(lastPayload(onChange).value).toBe('Reply to @[Walter White](walter) ')
      nowSpy.mockRestore()
    })

    it('restores the caret to the position of the undone edit', async () => {
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: 'Hi @[Walter White](walter)' }),
      )
      const textarea = getTextarea(container)
      await setCaret(textarea, 8)
      await typeInto(textarea, 'Hi WalteXr White', 9)
      await keyDown(textarea, { key: 'z', ctrlKey: true })
      expect(textarea.value).toBe('Hi Walter White')
      expect(textarea.selectionStart).toBe(8)
    })

    it('does not open the dropdown or record history when the parent rejects the edit', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ modelValue: 'hello', onChange, nothingFoundMessage: 'Nothing found' }),
      )
      const textarea = getTextarea(container)
      textarea.focus()
      await setCaret(textarea, 5)
      await typeInto(textarea, 'hello @', 7)
      await flush()

      expect(textarea.value).toBe('hello')
      expect(onChange).toHaveBeenCalledTimes(1)
      expect(queryAllByRole('listbox')).toHaveLength(0)
      expect(queryAllByText('Jesse Pinkman')).toHaveLength(0)

      await keyDown(textarea, { key: 'z', ctrlKey: true })
      await flush()
      expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('keeps the re-detected query open across repeated undo key presses', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: 'Hi?', onChange }))
      const textarea = getTextarea(container)
      textarea.focus()
      await setCaret(textarea, 3)
      await typeInto(textarea, 'Hi? @je', 7)
      await findByText('Jesse Pinkman')
      await waitFor(() => expect(textarea.hasAttribute('aria-activedescendant')).toBe(true))
      await keyDown(textarea, { key: 'Enter' })
      expect(textarea.value).toBe('Hi? Jesse Pinkman')
      await typeInto(textarea, 'Hi? Jesse Pinkman ok', 20)

      await keyDown(textarea, { key: 'z', metaKey: true })
      await keyDown(textarea, { key: 'z', metaKey: true })

      expect(lastPayload(onChange).value).toBe('Hi? @je')
      expect(textarea.selectionStart).toBe(7)
      expect(await findByText('Jesse Pinkman')).toBeTruthy()

      textarea.dispatchEvent(new Event('select', { bubbles: true }))
      await flush()
      expect(getByText('Jesse Pinkman')).toBeTruthy()
    })
  })

  describe('selection', () => {
    it('calls onSelectionChange with the caret after a mention is inserted', async () => {
      const onSelectionChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: '', onSelectionChange }),
      )
      await typeInto(getTextarea(container), '@jes')
      await fireEvent.click(await findByText('Jesse Pinkman'))
      expect(onSelectionChange.mock.calls.at(-1)?.[0]).toEqual({ start: 13, end: 13 })
    })

    it('reads a programmatic selection before handling a key press', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: 'Hi @[Walter White](walter) aa', onChange }),
      )
      const textarea = getTextarea(container)
      await setCaret(textarea, 16)
      textarea.setSelectionRange(17, 17)
      await keyDown(textarea, { key: 'a' })
      await typeInto(textarea, 'Hi Walter White aaa', 18)
      expect(lastPayload(onChange).value).toBe('Hi @[Walter White](walter) aaa')
      expect(textarea.selectionStart).toBe(18)
    })
  })

  describe('accessibility', () => {
    it('sets aria-invalid on the control when error is set', async () => {
      const { container } = await renderWithAct(() =>
        mentions({ ...defaultProps, error: 'Required' }),
      )
      expect(getTextarea(container).getAttribute('aria-invalid')).toBe('true')
    })

    it('hides the highlighter from assistive technologies', async () => {
      const { container } = await renderWithAct(() => mentions(defaultProps))
      expect(getHighlighter(container).getAttribute('aria-hidden')).toBe('true')
    })

    it('labels the suggestions listbox by default', async () => {
      const { container } = await renderWithAct(() => withUsers({ defaultValue: '' }))
      await typeInto(getTextarea(container), '@')
      await waitFor(() => expect(queryAllByRole('listbox')).toHaveLength(1))
      expect(getByRole('listbox').getAttribute('aria-label')).toBe('Suggestions')
    })

    it('removes aria-activedescendant when there are no options', async () => {
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: '', nothingFoundMessage: 'No users found' }),
      )
      const textarea = getTextarea(container)
      await typeInto(textarea, '@w')
      await waitFor(() => expect(textarea.hasAttribute('aria-activedescendant')).toBe(true))
      await typeInto(textarea, '@wzz')
      expect(await findByText('No users found')).toBeTruthy()
      expect(textarea.hasAttribute('aria-activedescendant')).toBe(false)
    })

    it('does not set aria-activedescendant when an async source resolves to no items', async () => {
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: '', nothingFoundMessage: 'No users found' }, {}, async () => []),
      )
      const textarea = getTextarea(container)
      await typeInto(textarea, '@w')
      expect(await findByText('No users found')).toBeTruthy()
      expect(textarea.hasAttribute('aria-activedescendant')).toBe(false)
    })

    it('exposes autocomplete accessibility attributes', async () => {
      const { container } = await renderWithAct(() => mentions(defaultProps))
      const textarea = getTextarea(container)
      expect(textarea.getAttribute('aria-autocomplete')).toBe('list')
      expect(textarea.getAttribute('aria-haspopup')).toBe('listbox')
    })

    it('uses the combobox role for single-line inputs', async () => {
      const { container } = await renderWithAct(() =>
        mentions({ ...defaultProps, singleLine: true }),
      )
      expect(container.querySelector('input')!.getAttribute('role')).toBe('combobox')
    })

    it('does not advertise a popup when no suggestions can open', async () => {
      const extra = ref<Record<string, any>>({ mode: 'static' })
      const { container } = await renderWithAct(() => mentions({ ...defaultProps, ...extra.value }))
      expect(getTextarea(container).hasAttribute('aria-haspopup')).toBe(false)
      expect(getTextarea(container).hasAttribute('aria-autocomplete')).toBe(false)
      extra.value = { disabled: true }
      await flush()
      expect(getTextarea(container).hasAttribute('aria-haspopup')).toBe(false)
      expect(getTextarea(container).hasAttribute('aria-autocomplete')).toBe(false)
    })
  })

  describe('IME composition', () => {
    it('does not move the selection with ArrowDown while composing', async () => {
      const { container } = await renderWithAct(() => withUsers({ defaultValue: '' }))
      const textarea = getTextarea(container)
      await typeInto(textarea, '@')
      await findByText('Jesse Pinkman')
      const notPrevented = await keyDown(textarea, {
        key: 'ArrowDown',
        code: 'ArrowDown',
        isComposing: true,
      })
      expect(notPrevented).toBe(true)
    })

    it('does not insert an option on Enter with keyCode 229', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: '', onChange }))
      const textarea = getTextarea(container)
      await typeInto(textarea, '@')
      await findByText('Jesse Pinkman')
      const notPrevented = await keyDown(textarea, { key: 'Enter', code: 'Enter', keyCode: 229 })
      expect(notPrevented).toBe(true)
      expect(onChange.mock.calls.some((call) => call[0].reason.type === 'mention-add')).toBe(false)
    })

    it('does not accept the inline suggestion on Enter while composing', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: '', onChange, suggestionsDisplay: 'inline' }),
      )
      const textarea = getTextarea(container)
      await typeInto(textarea, '@wa')
      expect(getGhost(container)).not.toBe(null)
      const notPrevented = await keyDown(textarea, {
        key: 'Enter',
        code: 'Enter',
        isComposing: true,
      })
      expect(notPrevented).toBe(true)
      expect(onChange.mock.calls.some((call) => call[0].reason.type === 'mention-add')).toBe(false)
    })
  })

  describe('inline suggestions', () => {
    const renderInline = (props: Record<string, any> = {}, data: any = users) =>
      renderWithAct(() =>
        withUsers({ defaultValue: '', suggestionsDisplay: 'inline', ...props }, {}, data),
      )

    it('renders the ghost only when the top suggestion starts with the query', async () => {
      const { container } = await renderInline()
      const textarea = getTextarea(container)
      await typeInto(textarea, '@wa')
      expect(getGhost(container)!.textContent).toContain('lter White')
      await typeInto(textarea, '@hit')
      expect(getGhost(container)).toBe(null)
    })

    it('renders the ghost for the first suggestion that starts with the query', async () => {
      const { container } = await renderInline({}, [
        users[1],
        { id: 'saul', display: 'Saul Goodman' },
      ])
      await typeInto(getTextarea(container), '@s')
      expect(getGhost(container)!.textContent).toContain('aul Goodman')
    })

    it('does not render the ghost while the query is loading', async () => {
      let resolve: (items: any[]) => void = () => {}
      const data = vi.fn(
        () =>
          new Promise<any[]>((r) => {
            resolve = r
          }),
      )
      const { container } = await renderInline({}, data)
      const textarea = getTextarea(container)
      await typeInto(textarea, '@w')
      await waitFor(() => expect(data).toHaveBeenCalledTimes(1))
      resolve([users[0]])
      await flush()
      expect(getGhost(container)).not.toBe(null)
      await typeInto(textarea, '@wa')
      expect(getGhost(container)).toBe(null)
      await waitFor(() => expect(data).toHaveBeenCalledTimes(2))
      resolve([users[0]])
      await flush()
      expect(getGhost(container)).not.toBe(null)
    })

    it('dismisses the ghost with Escape until the query changes', async () => {
      const { container } = await renderInline()
      const textarea = getTextarea(container)
      await typeInto(textarea, '@wa')
      expect(getGhost(container)).not.toBe(null)
      await keyDown(textarea, { key: 'Escape' })
      expect(getGhost(container)).toBe(null)
      expect(await keyDown(textarea, { key: 'Enter', code: 'Enter' })).toBe(true)
      await typeInto(textarea, '@wal')
      expect(getGhost(container)).not.toBe(null)
    })

    it('clears the query on blur', async () => {
      const { container } = await renderInline()
      const textarea = getTextarea(container)
      await typeInto(textarea, '@wa')
      expect(getGhost(container)).not.toBe(null)
      await fireEvent.blur(textarea)
      await flush()
      expect(getGhost(container)).toBe(null)
    })

    it('renders the ghost only when the caret is at the end of its line', async () => {
      const onChange = vi.fn()
      const { container } = await renderInline({ onChange, defaultValue: ' more' })
      const textarea = getTextarea(container)
      await setCaret(textarea, 0)
      await typeInto(textarea, '@wa more', 3)
      expect(getGhost(container)).toBe(null)
      expect(await keyDown(textarea, { key: 'Enter', code: 'Enter' })).toBe(true)
      expect(await keyDown(textarea, { key: 'Tab', code: 'Tab' })).toBe(true)
      expect(onChange.mock.calls.some((call) => call[0].reason.type === 'mention-add')).toBe(false)
    })

    it('renders the ghost when the text after the caret starts on the next line', async () => {
      const { container } = await renderInline({ defaultValue: '\nmore' })
      const textarea = getTextarea(container)
      await setCaret(textarea, 0)
      await typeInto(textarea, '@wa\nmore', 3)
      expect(getGhost(container)).not.toBe(null)
    })

    it('accepts the ghost with Enter', async () => {
      const onChange = vi.fn()
      const { container } = await renderInline({ onChange })
      const textarea = getTextarea(container)
      await typeInto(textarea, '@wa')
      expect(await keyDown(textarea, { key: 'Enter', code: 'Enter' })).toBe(false)
      expect(lastPayload(onChange).value).toBe('@[Walter White](walter)')
    })

    it('accepts the ghost with ArrowRight only at the end of the text', async () => {
      const onChange = vi.fn()
      const { container } = await renderInline({ onChange, defaultValue: '\nmore' })
      const textarea = getTextarea(container)
      await setCaret(textarea, 0)
      await typeInto(textarea, '@wa\nmore', 3)
      expect(getGhost(container)).not.toBe(null)
      expect(await keyDown(textarea, { key: 'ArrowRight' })).toBe(true)
      expect(await keyDown(textarea, { key: 'Enter', code: 'Enter' })).toBe(false)
      expect(lastPayload(onChange).value).toBe('@[Walter White](walter)\nmore')
    })
  })

  describe('clipboard', () => {
    const value = 'Hi @[Walter White](walter) there'

    it('copies plain text and the markup slice', async () => {
      const { container } = await renderWithAct(() => withUsers({ defaultValue: value }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 0, 15)
      const clipboardData = createClipboard()
      const event = await clipboardEvent(textarea, 'copy', clipboardData)
      expect(event.defaultPrevented).toBe(true)
      expect(clipboardData.store['text/plain']).toBe('Hi Walter White')
      expect(clipboardData.store['application/x-mantine-mentions']).toBe(
        'Hi @[Walter White](walter)',
      )
    })

    it('cuts the selection and emits the cut reason', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: value, onChange }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 2, 15)
      const clipboardData = createClipboard()
      await clipboardEvent(textarea, 'cut', clipboardData)
      expect(clipboardData.store['application/x-mantine-mentions']).toBe(' @[Walter White](walter)')
      const payload = lastPayload(onChange)
      expect(payload.value).toBe('Hi there')
      expect(payload.reason.type).toBe('cut')
      expect(textarea.selectionStart).toBe(2)
    })

    it('pastes markup from the custom clipboard type', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: 'Hey ', onChange }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 4)
      const clipboardData = createClipboard({
        'text/plain': 'Jesse Pinkman',
        'application/x-mantine-mentions': '@[Jesse Pinkman](jesse)',
      })
      const event = await clipboardEvent(textarea, 'paste', clipboardData)
      expect(event.defaultPrevented).toBe(true)
      const payload = lastPayload(onChange)
      expect(payload.value).toBe('Hey @[Jesse Pinkman](jesse)')
      expect(payload.reason.type).toBe('paste')
      expect(payload.mentions).toHaveLength(1)
      expect(textarea.selectionStart).toBe(17)
    })

    it('falls back to the default paste without the custom type', async () => {
      const { container } = await renderWithAct(() => withUsers({ defaultValue: 'Hey ' }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 4)
      const event = await clipboardEvent(
        textarea,
        'paste',
        createClipboard({ 'text/plain': 'plain' }),
      )
      expect(event.defaultPrevented).toBe(false)
    })

    it('respects user handlers that prevent default', async () => {
      const onCopy = vi.fn((event: ClipboardEvent) => event.preventDefault())
      const { container } = await renderWithAct(() => withUsers({ defaultValue: value, onCopy }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 0, 15)
      const clipboardData = createClipboard()
      await clipboardEvent(textarea, 'copy', clipboardData)
      expect(onCopy).toHaveBeenCalled()
      expect(clipboardData.store['application/x-mantine-mentions']).toBeUndefined()
    })

    it('writes only plain text when the selection starts or ends inside a mention', async () => {
      const { container } = await renderWithAct(() => withUsers({ defaultValue: value }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 5, 7)
      const clipboardData = createClipboard()
      await clipboardEvent(textarea, 'copy', clipboardData)
      expect(clipboardData.store['text/plain']).toBe('lt')
      expect(clipboardData.store['application/x-mantine-mentions']).toBeUndefined()
    })

    it('writes only plain text when the selection contains no mentions', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: 'Hey @[Walter White](walter)', onChange }),
      )
      const textarea = getTextarea(container)
      await setCaret(textarea, 0, 3)
      const copyData = createClipboard()
      await clipboardEvent(textarea, 'copy', copyData)
      expect(copyData.store).toEqual({ 'text/plain': 'Hey' })

      await setCaret(textarea, 0, 3)
      const cutData = createClipboard()
      await clipboardEvent(textarea, 'cut', cutData)
      expect(cutData.store).toEqual({ 'text/plain': 'Hey' })
      expect(lastPayload(onChange).value).toBe(' @[Walter White](walter)')
    })

    it('cuts whole mentions and carries them to the clipboard', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: value, onChange }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 5, 7)
      const clipboardData = createClipboard()
      await clipboardEvent(textarea, 'cut', clipboardData)
      expect(clipboardData.store['text/plain']).toBe('Walter White')
      expect(clipboardData.store['application/x-mantine-mentions']).toBe('@[Walter White](walter)')
      expect(lastPayload(onChange).value).toBe('Hi  there')

      await setCaret(textarea, 3)
      await clipboardEvent(textarea, 'paste', clipboardData)
      expect(lastPayload(onChange).value).toBe(value)
    })

    it('uses the default paste when the target sources cannot parse the markup', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() => withUsers({ defaultValue: '', onChange }))
      const textarea = getTextarea(container)
      await setCaret(textarea, 0)
      const event = await clipboardEvent(
        textarea,
        'paste',
        createClipboard({
          'text/plain': 'see bug',
          'application/x-mantine-mentions': 'see #[bug](42)',
        }),
      )
      expect(event.defaultPrevented).toBe(false)
      expect(onChange).not.toHaveBeenCalled()
    })

    it('uses the default paste when the pasted markup would exceed maxLength', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ defaultValue: 'Hey ', onChange, maxLength: 10 }),
      )
      const textarea = getTextarea(container)
      await setCaret(textarea, 4)
      const event = await clipboardEvent(
        textarea,
        'paste',
        createClipboard({
          'text/plain': 'Jesse Pinkman',
          'application/x-mantine-mentions': '@[Jesse Pinkman](jesse)',
        }),
      )
      expect(event.defaultPrevented).toBe(false)
      expect(onChange).not.toHaveBeenCalled()
    })

    it('replaces pasted newlines with spaces in single-line mode', async () => {
      const onChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ singleLine: true, defaultValue: '', onChange }),
      )
      const input = container.querySelector('input:not([type="hidden"])') as HTMLInputElement
      await setCaret(input, 0)
      await clipboardEvent(
        input,
        'paste',
        createClipboard({
          'text/plain': 'a\nWalter White',
          'application/x-mantine-mentions': 'a\n@[Walter White](walter)',
        }),
      )
      expect(lastPayload(onChange).value).toBe('a @[Walter White](walter)')
      expect(input.value).toBe('a Walter White')
      await setCaret(input, 14)
      await typeInto(input, 'a Walter White!', 15)
      const payload = lastPayload(onChange)
      expect(payload.value).toBe('a @[Walter White](walter)!')
      expect(payload.value).not.toContain('\n')
      expect(payload.mentions).toHaveLength(1)
    })
  })

  describe('mention chip clicks', () => {
    const chipProps = {
      defaultValue: 'Hi @[Walter White](walter) there',
      renderMention: ({ display }: any) => h('span', display),
    }

    it('keeps focus in the control and moves the caret to a mention boundary', async () => {
      const { container } = await renderWithAct(() => withUsers(chipProps))
      const textarea = getTextarea(container)
      const chip = container.querySelector('.mantine-Mentions-highlight') as HTMLElement
      expect(await mouseDown(chip, { clientX: 0 })).toBe(false)
      expect(document.activeElement).toBe(textarea)
      expect([3, 15]).toContain(textarea.selectionStart)
    })

    it.each([
      ['static', { mode: 'static' }],
      ['readOnly', { readOnly: true }],
      ['disabled', { disabled: true }],
    ])('ignores chip presses in a %s field', async (_name, props) => {
      const onSelectionChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ ...chipProps, onSelectionChange, ...props }),
      )
      expect(container.querySelector('[data-interactive]')).toBe(null)
      const chip = container.querySelector('.mantine-Mentions-highlight') as HTMLElement
      expect(await mouseDown(chip, { clientX: 0 })).toBe(true)
      expect(document.activeElement).not.toBe(getTextarea(container))
      expect(onSelectionChange).not.toHaveBeenCalled()
    })

    it('lets interactive content inside renderMention receive the mousedown', async () => {
      const { container } = await renderWithAct(() =>
        withUsers({
          defaultValue: 'Hi @[Walter White](walter) there',
          renderMention: ({ display }: any) => h('button', { type: 'button' }, display),
        }),
      )
      const button = container.querySelector('.mantine-Mentions-highlight button') as HTMLElement
      expect(await mouseDown(button)).toBe(true)
    })

    it('calls onSelectionChange when a mention chip click moves the caret', async () => {
      const onSelectionChange = vi.fn()
      const { container } = await renderWithAct(() =>
        withUsers({ ...chipProps, onSelectionChange }),
      )
      const textarea = getTextarea(container)
      const chip = container.querySelector('.mantine-Mentions-highlight') as HTMLElement
      await mouseDown(chip, { clientX: 0 })
      const [selection, mentionsList] = onSelectionChange.mock.calls.at(-1)!
      expect(selection).toEqual({ start: textarea.selectionStart, end: textarea.selectionStart })
      expect(mentionsList.map((mention: any) => mention.id)).toEqual(['walter'])
    })
  })

  describe('Escape inside a modal', () => {
    it('closes the dropdown first and the modal on the next Escape', async () => {
      const onClose = vi.fn()
      await renderWithAct(() =>
        h(Modal, { opened: true, onClose, title: 'Modal' }, () => withUsers({ defaultValue: '' })),
      )
      const textarea = document.querySelector('textarea') as HTMLTextAreaElement
      await typeInto(textarea, '@wa')
      await findByText('Walter White')
      await waitFor(() =>
        expect(textarea.getAttribute('data-mantine-stop-propagation')).toBe('true'),
      )
      await keyDown(textarea, { key: 'Escape' })
      expect(onClose).not.toHaveBeenCalled()
      await waitFor(() =>
        expect(textarea.hasAttribute('data-mantine-stop-propagation')).toBe(false),
      )
      await keyDown(textarea, { key: 'Escape' })
      expect(onClose).toHaveBeenCalled()
    })

    it('dismisses the inline ghost without closing the modal', async () => {
      const onClose = vi.fn()
      await renderWithAct(() =>
        h(Modal, { opened: true, onClose, title: 'Modal' }, () =>
          withUsers({ defaultValue: '', suggestionsDisplay: 'inline' }),
        ),
      )
      const textarea = document.querySelector('textarea') as HTMLTextAreaElement
      await typeInto(textarea, '@wa')
      expect(textarea.getAttribute('data-mantine-stop-propagation')).toBe('true')
      await keyDown(textarea, { key: 'Escape' })
      expect(onClose).not.toHaveBeenCalled()
      expect(textarea.hasAttribute('data-mantine-stop-propagation')).toBe(false)
    })
  })

  describe('Vue-specific behavior', () => {
    const users = [
      { id: 'walter', display: 'Walter White' },
      { id: 'jesse', display: 'Jesse Pinkman' },
      { id: 'saul', display: 'Saul Goodman' },
    ]

    /** Renders `<Mentions label="Message" {...props}>` with one `Mention` per entry. */
    const render = (
      props: Record<string, any> = {},
      sources: Record<string, any>[] = [{ data: users }],
    ) =>
      renderWithAct(() =>
        h(Mentions, { label: 'Message', ...props }, () =>
          sources.map((source) => h(Mention, source)),
        ),
      )

    const control = () =>
      document.querySelector<HTMLTextAreaElement>('textarea, input:not([type="hidden"])')!

    async function type(text: string) {
      const element = control()
      element.focus()
      const start = element.selectionStart ?? element.value.length
      const end = element.selectionEnd ?? element.value.length
      element.value = element.value.slice(0, start) + text + element.value.slice(end)
      const caret = start + text.length
      element.setSelectionRange(caret, caret)
      element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
      await flush()
    }

    const press = (key: string, options: KeyboardEventInit = {}) =>
      keyDown(control(), { key, ...options })

    const options = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))

    it('inserts mention markup with Enter and emits change payload', async () => {
      const onChange = vi.fn()
      const onUpdate = vi.fn()
      render({ onChange, 'onUpdate:modelValue': onUpdate })
      await type('Hi @wal')
      await press('Enter')
      const payload = onChange.mock.calls.at(-1)![0]
      expect(payload.value).toBe('Hi @[Walter White](walter)')
      expect(payload.plainTextValue).toBe('Hi Walter White')
      expect(payload.idValue).toBe('Hi walter')
      expect(payload.mentionId).toBe('walter')
      expect(payload.reason.type).toBe('mention-add')
      expect(payload.mentions).toEqual([
        expect.objectContaining({ id: 'walter', display: 'Walter White', trigger: '@' }),
      ])
      expect(onUpdate).toHaveBeenLastCalledWith('Hi @[Walter White](walter)')
      expect(control().value).toBe('Hi Walter White')
    })
    it('selects options with arrow keys', async () => {
      const onChange = vi.fn()
      render({ onChange })
      await type('@')
      expect(options()).toHaveLength(3)
      await press('ArrowDown')
      await press('Enter')
      expect(onChange.mock.calls.at(-1)![0].value).toBe('@[Jesse Pinkman](jesse)')
    })
    it('closes suggestions with Escape', async () => {
      const onChange = vi.fn()
      render({ onChange })
      await type('@wa')
      await press('Escape')
      await press('Enter')
      expect(onChange.mock.calls.every(([payload]) => payload.reason.type === 'input')).toBe(true)
    })
    it('appends space and calls onAdd', async () => {
      const onAdd = vi.fn()
      const onChange = vi.fn()
      render({ onChange }, [{ data: users, appendSpaceOnAdd: true, onAdd }])
      await type('@sa')
      await press('Enter')
      expect(onChange.mock.calls.at(-1)![0].value).toBe('@[Saul Goodman](saul) ')
      expect(onAdd).toHaveBeenCalledWith({
        id: 'saul',
        display: 'Saul Goodman',
        startPos: 0,
        endPos: 3,
      })
    })
    it('supports multiple triggers and custom markup', async () => {
      const onChange = vi.fn()
      render({ onChange }, [
        { trigger: '@', data: users },
        {
          trigger: '#',
          data: [{ id: 'bug', display: 'bug' }],
          markup: '#[__display__](tag:__id__)',
        },
      ])
      await type('#b')
      expect(options()[0].textContent).toBe('bug')
      await press('Enter')
      expect(onChange.mock.calls.at(-1)![0].value).toBe('#[bug](tag:bug)')
    })
    it('resolves async data', async () => {
      const data = vi.fn(async (query: string) =>
        users.filter((user) => user.display.toLowerCase().includes(query.toLowerCase())),
      )
      render({}, [{ data }])
      await type('@sau')
      expect(data).toHaveBeenCalledWith(
        'sau',
        expect.objectContaining({ signal: expect.anything() }),
      )
      expect(options().map((option) => option.textContent)).toEqual(['Saul Goodman'])
    })
    it('shows error message when async data rejects', async () => {
      render({}, [{ data: () => Promise.reject(new Error('boom')) }])
      await type('@a')
      expect(document.body.textContent).toContain('Failed to load suggestions')
    })
    it('does not open suggestions when readOnly', async () => {
      render({ readOnly: true })
      control().dispatchEvent(new InputEvent('input', { bubbles: true }))
      await flush()
      expect(options()).toHaveLength(0)
    })
    it('accepts inline suggestion with Tab', async () => {
      const onChange = vi.fn()
      render({ onChange, suggestionsDisplay: 'inline' })
      await type('@sa')
      expect(document.body.textContent).toContain('ul Goodman')
      await press('Tab')
      expect(onChange.mock.calls.at(-1)![0].value).toBe('@[Saul Goodman](saul)')
    })
    it('exposes Mention as a static component', () => {
      expect(Mentions.Mention).toBe(Mention)
    })
  })
})
