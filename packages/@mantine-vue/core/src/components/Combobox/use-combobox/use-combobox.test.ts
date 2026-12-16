import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent } from 'vue'
import { useCombobox } from './use-combobox'

const apps: Array<ReturnType<typeof createApp>> = []

/** Runs a composable inside a mounted component. */
function withSetup<T>(composable: () => T): T {
  let result!: T
  const app = createApp(
    defineComponent({
      setup() {
        result = composable()
        return () => null
      },
    }),
  )
  app.mount(document.createElement('div'))
  apps.push(app)
  return result
}

afterEach(() => {
  apps.splice(0).forEach((app) => app.unmount())
})

describe('@mantine-vue/core/Combobox/use-combobox', () => {
  it('supports uncontrolled opened state', () => {
    const store = withSetup(() => useCombobox({ defaultOpened: true }))
    expect(store.dropdownOpened).toBe(true)

    store.closeDropdown()
    expect(store.dropdownOpened).toBe(false)

    store.openDropdown()
    expect(store.dropdownOpened).toBe(true)

    store.toggleDropdown()
    expect(store.dropdownOpened).toBe(false)
  })

  it('supports controlled opened state', () => {
    const spy = vi.fn()
    const store = withSetup(() => useCombobox({ opened: true, onOpenedChange: spy }))
    expect(store.dropdownOpened).toBe(true)

    store.closeDropdown()
    expect(store.dropdownOpened).toBe(true)
    expect(spy).toHaveBeenCalledWith(false)

    store.toggleDropdown()
    expect(store.dropdownOpened).toBe(true)
    expect(spy).toHaveBeenCalledWith(false)
  })

  it('calls onDropdownOpen when dropdown is opened', () => {
    const spy = vi.fn()
    const store = withSetup(() => useCombobox({ onDropdownOpen: spy }))
    expect(spy).not.toHaveBeenCalled()

    store.openDropdown()
    expect(spy).toHaveBeenCalled()

    store.closeDropdown()
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('calls onDropdownClose when dropdown is closed', () => {
    const spy = vi.fn()
    const store = withSetup(() => useCombobox({ onDropdownClose: spy }))
    expect(spy).not.toHaveBeenCalled()

    store.openDropdown()
    expect(spy).not.toHaveBeenCalled()

    store.closeDropdown()
    expect(spy).toHaveBeenCalled()
  })
})

describe('@mantine-vue/core/Combobox/use-combobox shadow DOM support', () => {
  function createShadowContainer() {
    const host = document.createElement('div')
    const shadow = host.attachShadow({ mode: 'open' })
    const container = document.createElement('div')
    shadow.appendChild(container)
    document.body.appendChild(host)

    return { host, shadow, container }
  }

  function setupShadowCombobox() {
    const { host, shadow, container } = createShadowContainer()
    const store = withSetup(() => useCombobox({ defaultOpened: true }))

    const comboboxContainer = document.createElement('div')
    comboboxContainer.innerHTML = `
      <div>
        <input data-combobox-target />
        <div id="test-list-id" role="listbox">
          <div data-combobox-option id="option-1">Option 1</div>
          <div data-combobox-option id="option-2">Option 2</div>
          <div data-combobox-option id="option-3" data-combobox-disabled>Option 3 (disabled)</div>
          <div data-combobox-option id="option-4">Option 4</div>
        </div>
      </div>
    `
    container.appendChild(comboboxContainer)

    const targetElement = container.querySelector('[data-combobox-target]') as HTMLElement
    store.targetRef.value = targetElement

    store.setListId('test-list-id')

    return { host, shadow, container, store, targetElement }
  }

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('finds elements inside shadow DOM using selectOption', () => {
    const { store, shadow } = setupShadowCombobox()

    store.selectOption(0)

    const selectedOption = shadow.querySelector('[data-combobox-selected]')
    expect(selectedOption).toBeTruthy()
    expect(selectedOption?.id).toBe('option-1')
    expect(selectedOption?.hasAttribute('aria-selected')).toBe(false)
  })

  it('finds elements inside shadow DOM using selectNextOption', () => {
    const { store, shadow } = setupShadowCombobox()

    store.selectOption(0)

    store.selectNextOption()

    const selectedOption = shadow.querySelector('[data-combobox-selected]')
    expect(selectedOption?.id).toBe('option-2')
  })

  it('finds elements inside shadow DOM using selectPreviousOption', () => {
    const { store, shadow } = setupShadowCombobox()

    store.selectOption(1)

    store.selectPreviousOption()

    const selectedOption = shadow.querySelector('[data-combobox-selected]')
    expect(selectedOption?.id).toBe('option-1')
  })

  it('skips disabled options when navigating in shadow DOM', () => {
    const { store, shadow } = setupShadowCombobox()

    store.selectOption(1)

    store.selectNextOption()

    const selectedOption = shadow.querySelector('[data-combobox-selected]')
    expect(selectedOption?.id).toBe('option-4')
  })

  it('finds active option inside shadow DOM using selectActiveOption', () => {
    const { store, shadow, container } = setupShadowCombobox()

    const option2 = container.querySelector('#option-2') as HTMLElement
    option2.setAttribute('data-combobox-active', 'true')

    store.selectActiveOption()

    const selectedOption = shadow.querySelector('[data-combobox-selected]')
    expect(selectedOption?.id).toBe('option-2')
  })

  it('finds first available option inside shadow DOM using selectFirstOption', () => {
    const { store, shadow } = setupShadowCombobox()

    store.selectFirstOption()

    const selectedOption = shadow.querySelector('[data-combobox-selected]')
    expect(selectedOption?.id).toBe('option-1')
  })

  it('resets selected option inside shadow DOM using resetSelectedOption', () => {
    const { store, shadow } = setupShadowCombobox()

    store.selectOption(0)

    expect(shadow.querySelector('[data-combobox-selected]')).toBeTruthy()

    store.resetSelectedOption()

    expect(shadow.querySelector('[data-combobox-selected]')).toBeFalsy()
  })

  it('clicks selected option inside shadow DOM using clickSelectedOption', () => {
    const { store, container } = setupShadowCombobox()
    const clickSpy = vi.fn()

    const option1 = container.querySelector('#option-1') as HTMLElement
    option1.addEventListener('click', clickSpy)

    store.selectOption(0)

    store.clickSelectedOption()

    expect(clickSpy).toHaveBeenCalledTimes(1)
  })

  it('updates selected option index for active option in shadow DOM', async () => {
    const { store, container } = setupShadowCombobox()

    const option2 = container.querySelector('#option-2') as HTMLElement
    option2.setAttribute('data-combobox-active', 'true')

    store.updateSelectedOptionIndex('active')

    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(store.getSelectedOptionIndex()).toBe(1)
  })

  it('works with nested shadow DOMs', () => {
    const { host, container } = createShadowContainer()

    const nestedHost = document.createElement('div')
    const nestedShadow = nestedHost.attachShadow({ mode: 'open' })
    container.appendChild(nestedHost)

    const store = withSetup(() => useCombobox({ defaultOpened: true }))

    const comboboxContainer = document.createElement('div')
    comboboxContainer.innerHTML = `
      <div>
        <input data-combobox-target />
        <div id="nested-list-id" role="listbox">
          <div data-combobox-option id="nested-option-1">Nested Option 1</div>
          <div data-combobox-option id="nested-option-2">Nested Option 2</div>
        </div>
      </div>
    `
    nestedShadow.appendChild(comboboxContainer)

    const targetElement = nestedShadow.querySelector('[data-combobox-target]') as HTMLElement
    store.targetRef.value = targetElement

    store.setListId('nested-list-id')

    store.selectOption(0)

    const selectedOption = nestedShadow.querySelector('[data-combobox-selected]')
    expect(selectedOption).toBeTruthy()
    expect(selectedOption?.id).toBe('nested-option-1')

    document.body.removeChild(host)
  })

  it('loops from last to first option when loop is enabled', () => {
    const { store, shadow } = setupShadowCombobox()

    store.selectOption(3)

    expect(shadow.querySelector('[data-combobox-selected]')?.id).toBe('option-4')

    store.selectNextOption()

    const selectedOption = shadow.querySelector('[data-combobox-selected]')
    expect(selectedOption?.id).toBe('option-1')
  })

  it('loops from first to last option when loop is enabled', () => {
    const { store, shadow } = setupShadowCombobox()

    store.selectOption(0)

    expect(shadow.querySelector('[data-combobox-selected]')?.id).toBe('option-1')

    store.selectPreviousOption()

    const selectedOption = shadow.querySelector('[data-combobox-selected]')
    expect(selectedOption?.id).toBe('option-4')
  })

  it('does not loop when loop is disabled', () => {
    const { host, shadow, container } = createShadowContainer()
    const store = withSetup(() => useCombobox({ defaultOpened: true, loop: false }))

    const comboboxContainer = document.createElement('div')
    comboboxContainer.innerHTML = `
      <div>
        <input data-combobox-target />
        <div id="test-list-id" role="listbox">
          <div data-combobox-option id="option-1">Option 1</div>
          <div data-combobox-option id="option-2">Option 2</div>
        </div>
      </div>
    `
    container.appendChild(comboboxContainer)

    const targetElement = container.querySelector('[data-combobox-target]') as HTMLElement
    store.targetRef.value = targetElement

    store.setListId('test-list-id')

    store.selectOption(1)

    expect(shadow.querySelector('[data-combobox-selected]')?.id).toBe('option-2')

    store.selectNextOption()

    const selectedOption = shadow.querySelector('[data-combobox-selected]')
    expect(selectedOption?.id).toBe('option-2')

    document.body.removeChild(host)
  })
})

// Next, previous, first and last enabled options, through the store's navigation methods.
describe('@mantine-vue/core/Combobox/use-combobox option index', () => {
  const lists: HTMLElement[] = []
  afterEach(() => lists.splice(0).forEach((list) => list.remove()))

  function setup(count = 5, disabledIndices: number[] = [], loop = true) {
    const store = withSetup(() => useCombobox({ defaultOpened: true, loop }))
    const list = document.createElement('div')
    list.id = `index-list-${lists.length}`
    list.innerHTML = Array.from(
      { length: count },
      (_, index) =>
        `<div data-combobox-option id="o-${index}"${
          disabledIndices.includes(index) ? ' data-combobox-disabled="true"' : ''
        }></div>`,
    ).join('')
    document.body.appendChild(list)
    lists.push(list)
    store.setListId(list.id)
    return store
  }

  const next = (store: ReturnType<typeof useCombobox>, from: number) => {
    if (from >= 0) store.selectOption(from)
    return Number(store.selectNextOption()?.slice(2))
  }
  const previous = (store: ReturnType<typeof useCombobox>, from: number) => {
    if (from >= 0) store.selectOption(from)
    return Number(store.selectPreviousOption()?.slice(2))
  }

  it('returns correct next index for elements without disabled elements (loop: false)', () => {
    const store = setup(5, [], false)
    expect(next(store, 0)).toBe(1)
    expect(next(store, 2)).toBe(3)
    expect(next(store, 4)).toBe(4)
  })

  it('returns correct next index for elements without disabled elements (loop: true)', () => {
    const store = setup(5)
    expect(next(store, 0)).toBe(1)
    expect(next(store, 2)).toBe(3)
    expect(next(store, 4)).toBe(0)
  })

  it('returns correct next index if current index is -1', () => {
    expect(next(setup(5), -1)).toBe(0)
  })

  it('returns correct next index if next element is disabled', () => {
    const store = setup(10, [1, 3, 4, 6, 7, 8], false)
    expect(next(store, 0)).toBe(2)
    expect(next(store, 2)).toBe(5)
    expect(next(store, 5)).toBe(9)
  })

  it('returns correct previous index for elements without disabled elements (loop: false)', () => {
    const store = setup(5, [], false)
    expect(previous(store, 4)).toBe(3)
    expect(previous(store, 2)).toBe(1)
    expect(previous(store, 0)).toBe(0)
  })

  it('returns correct previous index for elements without disabled elements (loop: true)', () => {
    const store = setup(5)
    expect(previous(store, 4)).toBe(3)
    expect(previous(store, 2)).toBe(1)
    expect(previous(store, 0)).toBe(4)
  })

  it('returns correct previous index if current index is -1', () => {
    expect(previous(setup(5), -1)).toBe(4)
  })

  it('returns correct previous index if previous element is disabled', () => {
    const store = setup(10, [1, 3, 4, 6, 7, 8], false)
    expect(previous(store, 9)).toBe(5)
    expect(previous(store, 5)).toBe(2)
    expect(previous(store, 2)).toBe(0)
  })

  it('returns correct first index for elements without disabled elements', () => {
    expect(setup(5).selectFirstOption()).toBe('o-0')
  })

  it('returns correct first index when first element is disabled', () => {
    expect(setup(10, [0, 1, 2]).selectFirstOption()).toBe('o-3')
  })

  it('returns -1 if all elements are disabled', () => {
    const store = setup(5, [0, 1, 2, 3, 4])
    expect(store.selectFirstOption()).toBeNull()
    expect(store.selectNextOption()).toBeNull()
    expect(store.selectPreviousOption()).toBeNull()
  })
})
