import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { getByRole, userEvent } from './dom'
import { flush } from './render'
import { itSupportsFocusEvents, renderComponent, type ComponentTestOptions } from './shared'

export const inputDefaultProps = {
  label: 'test-label',
  description: 'test-description',
  error: 'test-error',
  withAsterisk: true,
  leftSection: 'test-left-section',
  rightSection: 'test-right-section',
}

export const inputStylesApiSelectors = [
  'root',
  'description',
  'error',
  'label',
  'wrapper',
  'required',
  'section',
]

export const inputWrapperQueries = {
  getLabel: (container: ParentNode) => container.querySelector('.mantine-InputWrapper-label')!,
  getError: (container: ParentNode) => container.querySelector('.mantine-InputWrapper-error')!,
  getRequired: (container: ParentNode) =>
    container.querySelector('.mantine-InputWrapper-required')!,
  getDescription: (container: ParentNode) =>
    container.querySelector('.mantine-InputWrapper-description')!,
}

async function renderInput(
  options: ComponentTestOptions,
  props: Record<string, any> = {},
  themeOverride?: any,
) {
  const result = renderComponent(options, props, undefined, themeOverride)
  await flush()
  return result
}

export function itConnectsLabelAndInput(
  options: ComponentTestOptions,
  name = 'connects label and input',
) {
  it(name, async () => {
    const { container } = await renderInput(options, { id: 'secret-test-id', label: 'Test label' })
    expect(container.querySelector('[for="secret-test-id"]')).not.toBe(null)
    expect(container.querySelector('#secret-test-id')).not.toBe(null)
  })
}

export function itHandlesSwitchCheckboxState(
  options: ComponentTestOptions,
  name = 'handles switch checkbox state',
) {
  describe(name, () => {
    it('correctly handles controlled switch checkbox state', async () => {
      const spy = vi.fn()
      await renderInput(options, { checked: false, onChange: spy })
      expect((getByRole('switch') as HTMLInputElement).checked).toBe(false)
      await userEvent.click(getByRole('switch'))
      expect(spy).toHaveBeenCalledTimes(1)
      expect((getByRole('switch') as HTMLInputElement).checked).toBe(false)
    })

    it('correctly handles uncontrolled switch checkbox state', async () => {
      await renderInput(options, { defaultChecked: false })
      expect((getByRole('switch') as HTMLInputElement).checked).toBe(false)
      await userEvent.click(getByRole('switch'))
      expect((getByRole('switch') as HTMLInputElement).checked).toBe(true)
    })
  })
}

export function itSupportsInputAsterisk(
  options: ComponentTestOptions,
  name = 'supports combination of withAsterisk and required props',
) {
  it(name, async () => {
    const cases: Array<[boolean, boolean, boolean]> = [
      [false, false, false],
      [true, false, false],
      [false, true, true],
      [true, true, true],
    ]

    for (const [required, withAsterisk, visible] of cases) {
      const { container, unmount } = await renderInput(options, { required, withAsterisk })
      expect(inputWrapperQueries.getRequired(container) !== null).toBe(visible)
      unmount()
    }
  })
}

export function itSupportsInputContainer(
  options: ComponentTestOptions,
  name = 'supports inputContainer prop',
) {
  it(name, async () => {
    const { container } = await renderInput(options, {
      inputContainer: (children: any) => h('div', { class: 'test-input-container' }, children),
    })
    expect(container.querySelector('.test-input-container')).not.toBe(null)
    expect(container.querySelector('.test-input-container .mantine-Input-input')).not.toBe(null)
  })
}

export function itSupportsInputSections(
  options: ComponentTestOptions,
  name = 'supports Input sections',
) {
  const sectionWithText = (container: HTMLElement, text: string) =>
    Array.from(container.querySelectorAll('[data-position]')).find(
      (element) => element.textContent?.trim() === text,
    )

  describe(name, () => {
    it('supports rightSection', async () => {
      const { container } = await renderInput(options, { rightSection: 'test-right-section' })
      expect(sectionWithText(container, 'test-right-section')).toBeTruthy()
    })

    it('supports leftSection', async () => {
      const { container } = await renderInput(options, { leftSection: 'test-left-section' })
      expect(sectionWithText(container, 'test-left-section')).toBeTruthy()
    })

    it('supports rightSectionProps', async () => {
      const { container } = await renderInput(options, {
        rightSection: 'test-right-section',
        rightSectionProps: { 'data-test': 'test' },
      })
      expect(sectionWithText(container, 'test-right-section')!.getAttribute('data-test')).toBe(
        'test',
      )
    })

    it('supports leftSectionProps', async () => {
      const { container } = await renderInput(options, {
        leftSection: 'test-left-section',
        leftSectionProps: { 'data-test': 'test' },
      })
      expect(sectionWithText(container, 'test-left-section')!.getAttribute('data-test')).toBe(
        'test',
      )
    })
  })
}

export function itSupportsInputWrapperElements(
  options: ComponentTestOptions,
  name = 'supports InputWrapper elements',
) {
  it(`${name}: label`, async () => {
    const { container } = await renderInput(options, { label: 'test-label', withAsterisk: false })
    expect(inputWrapperQueries.getLabel(container).textContent).toBe('test-label')
  })

  it(`${name}: description`, async () => {
    const { container } = await renderInput(options, { description: 'test-description' })
    expect(inputWrapperQueries.getDescription(container).textContent).toBe('test-description')
  })

  it(`${name}: error`, async () => {
    const { container } = await renderInput(options, { error: 'test-error' })
    expect(inputWrapperQueries.getError(container).textContent).toBe('test-error')
  })

  it(`${name}: labelProps`, async () => {
    const { container } = await renderInput(options, { labelProps: { 'data-test-label': true } })
    expect(inputWrapperQueries.getLabel(container).hasAttribute('data-test-label')).toBe(true)
  })

  it(`${name}: descriptionProps`, async () => {
    const { container } = await renderInput(options, {
      descriptionProps: { 'data-test-description': true },
    })
    expect(
      inputWrapperQueries.getDescription(container).hasAttribute('data-test-description'),
    ).toBe(true)
  })

  it(`${name}: errorProps`, async () => {
    const { container } = await renderInput(options, { errorProps: { 'data-test-error': true } })
    expect(inputWrapperQueries.getError(container).hasAttribute('data-test-error')).toBe(true)
  })
}

export function itSupportsInputWrapperOrder(
  options: ComponentTestOptions,
  name = 'supports inputWrapperOrder prop',
) {
  it(name, async () => {
    const { container, rerender } = await renderInput(options, {
      inputWrapperOrder: ['error', 'label'],
    })
    expect(inputWrapperQueries.getError(container).nextElementSibling).toBe(
      inputWrapperQueries.getLabel(container),
    )

    await rerender(() =>
      h(options.component, { ...options.props, inputWrapperOrder: ['label', 'error'] }),
    )
    expect(inputWrapperQueries.getLabel(container).nextElementSibling).toBe(
      inputWrapperQueries.getError(container),
    )
  })
}

export function itSupportsInputWrapperProps(
  options: ComponentTestOptions,
  name = 'supports InputWrapper props',
) {
  describe(name, () => {
    itSupportsInputAsterisk(options)
    itSupportsInputContainer(options)
    itSupportsInputWrapperElements(options)
    itSupportsInputWrapperOrder(options)
  })
}

export function itSupportsInputProps(
  options: ComponentTestOptions & { selector: string; focus?: boolean },
  name = 'supports input props',
) {
  describe(name, () => {
    itSupportsInputWrapperProps(options)
    itSupportsInputSections(options)
    if (options.focus !== false) {
      itSupportsFocusEvents(options)
    }
  })
}

export function itSupportsSharedInputDefaults(
  options: ComponentTestOptions & {
    sizeSelector?: string
    componentName: string
    withWrapper?: boolean
  },
  name = 'inherits defaults from theme.components.Input and theme.components.InputWrapper',
) {
  const sized = (container: HTMLElement) =>
    container.querySelector(options.sizeSelector ?? '[data-size]')

  describe(name, () => {
    it('inherits size from theme.components.Input.defaultProps', async () => {
      const { container } = await renderInput(
        options,
        {},
        { components: { Input: { defaultProps: { size: 'xl' } } } },
      )
      expect(sized(container)?.getAttribute('data-size')).toBe('xl')
    })

    if (options.withWrapper !== false) {
      it('inherits withAsterisk from theme.components.InputWrapper.defaultProps', async () => {
        const { container } = await renderInput(
          options,
          { label: 'test-label' },
          { components: { InputWrapper: { defaultProps: { withAsterisk: true } } } },
        )
        expect(container.querySelector('.mantine-InputWrapper-required')).not.toBe(null)
      })
    }

    it('component-specific defaults override umbrella defaults', async () => {
      const { container } = await renderInput(
        options,
        {},
        {
          components: {
            Input: { defaultProps: { size: 'xl' } },
            [options.componentName]: { defaultProps: { size: 'xs' } },
          },
        },
      )
      expect(sized(container)?.getAttribute('data-size')).toBe('xs')
    })

    it('caller props override umbrella defaults', async () => {
      const { container } = await renderInput(
        options,
        { size: 'sm' },
        { components: { Input: { defaultProps: { size: 'xl' } } } },
      )
      expect(sized(container)?.getAttribute('data-size')).toBe('sm')
    })
  })
}

/** Simulates autofill or an extension setting the value without focusing the field. */
export async function externalInputFill(input: HTMLElement, value: string) {
  if (document.activeElement === input) {
    input.blur()
  }
  ;(input as HTMLInputElement).value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await flush()
}
