import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { getByRole, render, userEvent, waitFor } from '@mantine-vue-tests/core'
import { Modal } from '../Modal'
import { Menu } from './Menu'

const Fixture = defineComponent({
  props: { focusParent: Boolean },
  setup(props) {
    const opened = ref(false)
    const search = ref<any>(null)

    return () => [
      h(
        Menu,
        { defaultOpened: true, closeOnClickOutside: false, trapFocus: false },
        {
          default: () => [
            h(Menu.Target, null, () => h('button', { type: 'button' }, 'Commands')),
            h(Menu.Dropdown, null, () => [
              h(Menu.Search, { 'aria-label': 'Search commands', ref: search }),
              h(
                Menu,
                { withinPortal: false },
                {
                  default: () => [
                    h(Menu.Target, null, () => h('button', { type: 'button' }, 'Actions')),
                    h(Menu.Dropdown, null, () =>
                      h(
                        Menu.Item,
                        {
                          onClick: () => {
                            if (props.focusParent) {
                              const element = search.value?.$el ?? search.value
                              ;(element?.matches?.('input')
                                ? element
                                : element?.querySelector?.('input')
                              )?.focus()
                            }
                            opened.value = true
                          },
                        },
                        () => 'Rename',
                      ),
                    ),
                  ],
                },
              ),
            ]),
          ],
        },
      ),
      h(
        Modal,
        { opened: opened.value, onClose: () => (opened.value = false), title: 'Rename dialog' },
        () => h('button', { type: 'button', onClick: () => (opened.value = false) }, 'Save'),
      ),
    ]
  },
})

describe('@mantine-vue/core/Menu item focus return', () => {
  it.each([false, true])(
    'restores focus after an item opens a modal (explicit parent focus: %s)',
    async (focusParent) => {
      render(() => h(Fixture, { focusParent }))
      const target = getByRole('button', { name: 'Actions' })
      await userEvent.click(target)
      await userEvent.click(getByRole('menuitem', { name: 'Rename' }))
      const dialog = getByRole('dialog', { name: 'Rename dialog' })
      await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
      await userEvent.click(getByRole('button', { name: 'Save' }))
      const expected = focusParent
        ? document.querySelector('input[aria-label="Search commands"]')
        : target
      await waitFor(() => expect(document.activeElement).toBe(expected))
    },
  )
})
