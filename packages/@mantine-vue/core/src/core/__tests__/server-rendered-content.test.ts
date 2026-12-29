import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick, reactive } from 'vue'
import { fireEvent, render, userEvent } from '@mantine-vue-tests/core'
import * as components from '../../components'

/**
 * Apps created with `createSSRApp` keep the hydration renderer after the first render. It takes
 * a component vnode that was already mounted for server-rendered markup, so content that goes
 * away and comes back, or is displayed in several places, must not reuse the same vnode.
 */
createSSRApp({ render: () => null })

const content = (tag: string) =>
  defineComponent({ setup: () => () => h(tag, { 'data-content': tag }, tag) })

const One = content('i')
const Two = content('b')

const displayed = () =>
  Array.from(document.querySelectorAll('[data-content]')).map((node) => node.textContent)

/** Slots of a compiled template are stable: the parent does not provide new ones on update. */
function renderTemplate<State extends object>(template: string, initialState: State) {
  const state = reactive(initialState) as State
  const App = defineComponent({
    components: {
      ...(components as any),
      MenuCheckboxItem: components.Menu.CheckboxItem,
      MenuDropdown: components.Menu.Dropdown,
      StepperStep: components.Stepper.Step,
      ListItem: components.List.Item,
      One,
      Two,
    },
    setup: () => ({ state }),
    template,
  })
  render(() => h(App))
  return state as any
}

async function flush() {
  await nextTick()
  await nextTick()
}

interface ToggleCase {
  template: string
  state?: Record<string, any>
  /** Values assigned to `state.value`, repeated three times, with the expected content. */
  steps: [value: any, expected: string[]][]
}

const toggleCases: Record<string, ToggleCase> = {
  'Notification icon': {
    template:
      '<Notification :loading="state.value"><template #icon><One /></template></Notification>',
    steps: [
      [false, ['i']],
      [true, []],
    ],
  },
  'Indicator label': {
    template: '<Indicator :disabled="state.value"><template #label><One /></template></Indicator>',
    steps: [
      [false, ['i']],
      [true, []],
    ],
  },
  'Modal title': {
    template:
      '<Modal :opened="state.value" :within-portal="false" @close="() => {}"><template #title><One /></template></Modal>',
    steps: [
      [true, ['i']],
      [false, []],
    ],
  },
  'Drawer title': {
    template:
      '<Drawer :opened="state.value" :within-portal="false" @close="() => {}"><template #title><One /></template></Drawer>',
    steps: [
      [true, ['i']],
      [false, []],
    ],
  },
  'Stepper.Step icons': {
    template:
      '<Stepper :active="state.value"><StepperStep><template #icon><One /></template><template #completedIcon><Two /></template></StepperStep></Stepper>',
    steps: [
      [0, ['i']],
      [1, ['b']],
    ],
  },
  'Input loading': {
    template:
      '<TextInput :loading="state.value"><template #rightSection><One /></template></TextInput>',
    steps: [
      [false, ['i']],
      [true, []],
    ],
  },
  'Menu.CheckboxItem icon': {
    template:
      '<Menu opened :within-portal="false" :check-icon="state.icon"><MenuDropdown><MenuCheckboxItem :checked="state.value">Item</MenuCheckboxItem></MenuDropdown></Menu>',
    state: { icon: h(One) },
    steps: [
      [true, ['i']],
      [false, []],
    ],
  },
}

describe('content in server-rendered apps', () => {
  it.each(Object.entries(toggleCases))('is displayed again: %s', async (_, options) => {
    const state = renderTemplate(options.template, {
      value: options.steps[0][0],
      ...options.state,
    })

    for (let i = 0; i < 3; i += 1) {
      for (const [value, expected] of options.steps) {
        state.value = value
        await flush()
        expect(displayed()).toEqual(expected)
      }
    }
  })

  it('is displayed again: Switch labels', async () => {
    renderTemplate(
      '<Switch><template #onLabel><One /></template><template #offLabel><Two /></template></Switch>',
      {},
    )

    for (let i = 0; i < 3; i += 1) {
      expect(displayed()).toEqual(['b'])
      await userEvent.click(document.querySelector('input')!)
      expect(displayed()).toEqual(['i'])
      await userEvent.click(document.querySelector('input')!)
    }
  })

  it('is displayed again: Slider label', async () => {
    renderTemplate('<Slider><template #label><One /></template></Slider>', {})
    const slider = document.querySelector('.mantine-Slider-trackContainer')!

    for (let i = 0; i < 3; i += 1) {
      await fireEvent.mouseEnter(slider)
      await flush()
      expect(displayed()).toEqual(['i'])
      await fireEvent.mouseLeave(slider)
      await flush()
      expect(displayed()).toEqual([])
    }
  })

  it('is displayed again: Tree node label', async () => {
    renderTemplate('<Tree :data="state.data" />', {
      data: [{ value: 'a', label: 'a', children: [{ value: 'b', label: h(One) }] }],
    })
    const label = document.querySelector('.mantine-Tree-label')!

    for (let i = 0; i < 3; i += 1) {
      await fireEvent.click(label)
      await flush()
      expect(displayed()).toEqual(['i'])
      await fireEvent.click(label)
      await flush()
      expect(displayed()).toEqual([])
    }
  })

  it('is displayed again: ComboboxPopover options', async () => {
    render(() =>
      h(
        components.ComboboxPopover,
        {
          data: ['a', 'b'],
          searchable: true,
          comboboxProps: { withinPortal: false, keepMounted: false },
        } as any,
        () => h(components.ComboboxPopover.Target, null, () => h('button', 'Toggle')),
      ),
    )
    const button = document.querySelector('button')!
    const options = () => document.querySelectorAll('[role="option"]').length

    for (let i = 0; i < 3; i += 1) {
      await userEvent.click(button)
      await flush()
      expect(options()).toBe(2)
      await userEvent.click(button)
      await flush()
      expect(options()).toBe(0)
    }
  })

  it.each([
    [
      'Breadcrumbs separator',
      '<Breadcrumbs :separator="state.node"><a>1</a><a>2</a><a>3</a></Breadcrumbs>',
      2,
    ],
    [
      'List icon',
      '<List :icon="state.node"><ListItem>1</ListItem><ListItem>2</ListItem></List>',
      2,
    ],
  ])('is displayed in several places: %s', async (_, template, count) => {
    renderTemplate(template, { node: h(One) })
    await flush()
    expect(displayed()).toEqual(Array.from({ length: count }, () => 'i'))
  })
})
