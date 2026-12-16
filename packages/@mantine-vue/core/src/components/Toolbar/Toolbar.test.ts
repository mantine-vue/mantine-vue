import { flush, getAllByRole, getByRole, render, tests, userEvent } from '@mantine-vue-tests/core'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { DirectionProvider } from '../../core'
import { Toolbar } from './Toolbar'

const toggles = () => [
  h(Toolbar.Toggle, null, () => 'Bold'),
  h(Toolbar.Toggle, null, () => 'Italic'),
  h(Toolbar.Toggle, null, () => 'Underline'),
]

const renderToolbar = (props: Record<string, any> = {}) => render(() => h(Toolbar, props, toggles))

const getTabIndexes = () => getAllByRole('button').map((button) => button.tabIndex)

/** Presses a key on the focused element. */
const press = (key: string) => userEvent.keyboard(document.activeElement ?? document.body, key)

async function focus(element: HTMLElement) {
  element.focus()
  await flush()
}

function historyToolbar({
  redoDisabled,
  withUndo = true,
}: {
  redoDisabled: boolean
  withUndo?: boolean
}) {
  return h(Toolbar, null, () => [
    withUndo ? h(Toolbar.Toggle, { key: 'undo' }, () => 'Undo') : null,
    h(Toolbar.Toggle, { key: 'redo', disabled: redoDisabled }, () => 'Redo'),
    h(Toolbar.Toggle, { key: 'bold' }, () => 'Bold'),
    h(Toolbar.Toggle, { key: 'italic' }, () => 'Italic'),
  ])
}

describe('@mantine-vue/core/Toolbar', () => {
  tests.itSupportsSystemProps({
    component: Toolbar,
    props: {},
    slots: { default: toggles },
    children: true,
    displayName: 'Toolbar',
    stylesApiSelectors: ['root', 'toggle'],
    selector: '.mantine-Toolbar-root',
  })

  it('renders with role="toolbar"', () => {
    renderToolbar()
    expect(getByRole('toolbar')).toBeTruthy()
  })

  it('sets aria-orientation to horizontal by default', () => {
    renderToolbar()
    expect(getByRole('toolbar').getAttribute('aria-orientation')).toBe('horizontal')
  })

  it('sets aria-orientation to vertical when specified', () => {
    renderToolbar({ orientation: 'vertical' })
    expect(getByRole('toolbar').getAttribute('aria-orientation')).toBe('vertical')
  })

  it('navigates with arrow keys in horizontal mode', async () => {
    renderToolbar()
    const buttons = getAllByRole('button')
    await focus(buttons[0])

    await press('ArrowRight')
    expect(document.activeElement).toBe(buttons[1])

    await press('ArrowRight')
    expect(document.activeElement).toBe(buttons[2])
  })

  it('navigates with arrow keys in vertical mode', async () => {
    renderToolbar({ orientation: 'vertical' })
    const buttons = getAllByRole('button')
    await focus(buttons[0])

    await press('ArrowDown')
    expect(document.activeElement).toBe(buttons[1])
  })

  it('loops navigation when loop is true', async () => {
    renderToolbar({ loop: true })
    const buttons = getAllByRole('button')
    await focus(buttons[2])

    await press('ArrowRight')
    expect(document.activeElement).toBe(buttons[0])
  })

  it('does not loop navigation when loop is false', async () => {
    renderToolbar({ loop: false })
    const buttons = getAllByRole('button')
    await focus(buttons[2])

    await press('ArrowRight')
    expect(document.activeElement).toBe(buttons[2])
  })

  it('navigates to first item with Home key', async () => {
    renderToolbar()
    const buttons = getAllByRole('button')
    await focus(buttons[2])

    await press('Home')
    expect(document.activeElement).toBe(buttons[0])
  })

  it('navigates to last item with End key', async () => {
    renderToolbar()
    const buttons = getAllByRole('button')
    await focus(buttons[0])

    await press('End')
    expect(document.activeElement).toBe(buttons[2])
  })

  it('sets roving tabindex that follows arrow key navigation', async () => {
    renderToolbar()
    expect(getTabIndexes()).toStrictEqual([0, -1, -1])

    await focus(getAllByRole('button')[0])
    await press('ArrowRight')
    expect(getTabIndexes()).toStrictEqual([-1, 0, -1])
  })

  it('is a single tab stop: Tab enters on the tabbable item and the next Tab leaves', async () => {
    render(() => [
      h('button', { type: 'button' }, 'Before'),
      h(Toolbar, null, toggles),
      h('button', { type: 'button' }, 'After'),
    ])

    await focus(getByRole('button', { name: 'Before' }))

    await userEvent.tab()
    expect(document.activeElement).toBe(getByRole('button', { name: 'Bold' }))

    await userEvent.tab()
    expect(document.activeElement).toBe(getByRole('button', { name: 'After' }))
  })

  it('tracks the tab stop when an item is focused with the mouse', async () => {
    renderToolbar()
    await userEvent.click(getByRole('button', { name: 'Underline' }))
    expect(getTabIndexes()).toStrictEqual([-1, -1, 0])
  })

  it('skips disabled items during arrow key navigation', async () => {
    render(() =>
      h(Toolbar, null, () => [
        h(Toolbar.Toggle, null, () => 'Bold'),
        h(Toolbar.Toggle, { disabled: true }, () => 'Italic'),
        h(Toolbar.Toggle, null, () => 'Underline'),
      ]),
    )
    const buttons = getAllByRole('button')
    await focus(buttons[0])

    await press('ArrowRight')
    expect(document.activeElement).toBe(buttons[2])
    expect(buttons[1].tabIndex).toBe(-1)
  })

  it('inverts horizontal arrow keys in rtl direction', async () => {
    render(() =>
      h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
        h(Toolbar, null, toggles),
      ),
    )
    const buttons = getAllByRole('button')
    await focus(buttons[0])

    await press('ArrowLeft')
    expect(document.activeElement).toBe(buttons[1])

    await press('ArrowRight')
    expect(document.activeElement).toBe(buttons[0])
  })

  it('keeps keyboard navigation and roving tabindex when a consumer ref is passed', async () => {
    const rootRef = ref<HTMLDivElement | null>(null)
    renderToolbar({ rootRef })

    expect(rootRef.value).toBe(getByRole('toolbar'))
    expect(getTabIndexes()).toStrictEqual([0, -1, -1])

    await focus(getAllByRole('button')[0])
    await press('ArrowRight')
    expect(document.activeElement).toBe(getAllByRole('button')[1])
  })

  it('keeps a single tab stop when an item mounts without Toolbar re-render', async () => {
    const showB = ref(true)
    const showC = ref(false)
    const DynamicItems = () => [
      h(Toolbar.Toggle, { key: 'a' }, () => 'A'),
      showB.value ? h(Toolbar.Toggle, { key: 'b' }, () => 'B') : null,
      showC.value ? h(Toolbar.Toggle, { key: 'c' }, () => 'C') : null,
    ]
    render(() => h(Toolbar, null, () => h(DynamicItems)))
    expect(getTabIndexes()).toStrictEqual([0, -1])

    showC.value = true
    await flush()

    expect(getTabIndexes()).toStrictEqual([0, -1, -1])
  })

  it('moves the tab stop to a remaining item when the active item unmounts without Toolbar re-render', async () => {
    const showB = ref(true)
    const DynamicItems = () => [
      h(Toolbar.Toggle, { key: 'a' }, () => 'A'),
      showB.value ? h(Toolbar.Toggle, { key: 'b' }, () => 'B') : null,
    ]
    render(() => h(Toolbar, null, () => h(DynamicItems)))

    await focus(getByRole('button', { name: 'B' }))
    expect(getTabIndexes()).toStrictEqual([-1, 0])

    showB.value = false
    await flush()

    expect(getTabIndexes()).toStrictEqual([0])
  })

  it('keeps the tab stop on the focused item when an earlier item becomes enabled', async () => {
    const { rerender } = render(() => historyToolbar({ redoDisabled: true }))
    const bold = getByRole('button', { name: 'Bold' })
    await userEvent.click(bold)
    expect(getTabIndexes()).toStrictEqual([-1, -1, 0, -1])

    await rerender(() => historyToolbar({ redoDisabled: false }))
    await flush()

    expect(document.activeElement).toBe(bold)
    expect(getTabIndexes()).toStrictEqual([-1, -1, 0, -1])
  })

  it('keeps the tab stop on the focused item when an earlier item becomes disabled', async () => {
    const { rerender } = render(() => historyToolbar({ redoDisabled: false }))
    const italic = getByRole('button', { name: 'Italic' })
    await userEvent.click(italic)
    expect(getTabIndexes()).toStrictEqual([-1, -1, -1, 0])

    await rerender(() => historyToolbar({ redoDisabled: true }))
    await flush()

    expect(document.activeElement).toBe(italic)
    expect(getTabIndexes()).toStrictEqual([-1, -1, -1, 0])
  })

  it('keeps the tab stop on the focused item when an item is inserted before it', async () => {
    const { rerender } = render(() => historyToolbar({ redoDisabled: false, withUndo: false }))
    const bold = getByRole('button', { name: 'Bold' })
    await userEvent.click(bold)
    expect(getTabIndexes()).toStrictEqual([-1, 0, -1])

    await rerender(() => historyToolbar({ redoDisabled: false }))
    await flush()

    expect(document.activeElement).toBe(bold)
    expect(getTabIndexes()).toStrictEqual([-1, -1, 0, -1])
  })

  it('moves the tab stop to the first enabled item when the active item becomes disabled', async () => {
    const { rerender } = render(() => historyToolbar({ redoDisabled: false }))
    await userEvent.click(getByRole('button', { name: 'Redo' }))
    expect(getTabIndexes()).toStrictEqual([-1, 0, -1, -1])

    await rerender(() => historyToolbar({ redoDisabled: true }))
    await flush()

    expect(getTabIndexes()).toStrictEqual([0, -1, -1, -1])
  })

  it('applies vars and styles for the toggle selector to Toolbar.Toggle', () => {
    render(() =>
      h(
        Toolbar,
        {
          vars: () => ({ root: {}, toggle: { '--toolbar-toggle-active-bg': 'rgb(1, 2, 3)' } }),
          styles: { toggle: { fontSize: '17px' } },
        },
        () => h(Toolbar.Toggle, null, () => 'Bold'),
      ),
    )
    const button = getByRole('button', { name: 'Bold' })
    expect(button.style.fontSize).toBe('17px')
    expect(button.style.getPropertyValue('--toolbar-toggle-active-bg')).toBe('rgb(1, 2, 3)')
  })

  it('renders with border by default', () => {
    renderToolbar()
    expect(getByRole('toolbar').hasAttribute('data-with-border')).toBe(true)
  })

  it('does not render border when withBorder is false', () => {
    renderToolbar({ withBorder: false })
    expect(getByRole('toolbar').hasAttribute('data-with-border')).toBe(false)
  })

  it('renders Toolbar.Divider', () => {
    const { container } = render(() =>
      h(Toolbar, null, () => [
        h(Toolbar.Toggle, null, () => 'Bold'),
        h(Toolbar.Divider),
        h(Toolbar.Toggle, null, () => 'Italic'),
      ]),
    )
    expect(container.querySelector('.mantine-Toolbar-divider')).not.toBe(null)
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any) {
      return render(() => h(component)).wrapper
    }

    it('updates single and multiple uncontrolled toggle groups', async () => {
      const Demo = defineComponent({
        render: () =>
          h(Toolbar, null, () => [
            h(Toolbar.ToggleGroup, { type: 'multiple' }, () => [
              h(Toolbar.ToggleItem, { value: 'bold', 'aria-label': 'Bold' }),
              h(Toolbar.ToggleItem, { value: 'italic', 'aria-label': 'Italic' }),
            ]),
            h(Toolbar.ToggleGroup, { type: 'single', defaultValue: 'left' }, () => [
              h(Toolbar.ToggleItem, { value: 'left', 'aria-label': 'Left' }),
              h(Toolbar.ToggleItem, { value: 'right', 'aria-label': 'Right' }),
            ]),
          ]),
      })
      const wrapper = withProvider(Demo)
      const bold = wrapper.get('[aria-label="Bold"]')
      const left = wrapper.get('[aria-label="Left"]')
      const right = wrapper.get('[aria-label="Right"]')

      await bold.trigger('click')
      expect(bold.attributes('aria-pressed')).toBe('true')
      expect(left.attributes('aria-pressed')).toBe('true')
      await right.trigger('click')
      expect(left.attributes('aria-pressed')).toBe('false')
      expect(right.attributes('aria-pressed')).toBe('true')
    })
  })
})
