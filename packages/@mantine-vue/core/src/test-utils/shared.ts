import { expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { DEFAULT_THEME, type MantineThemeOverride } from '../core/MantineProvider'
import { expectStyle, fireEvent } from './dom'
import { flush, render } from './render'

type Slots = Record<string, (...args: any[]) => any>

export interface ComponentTestOptions {
  /** Component under test. */
  component: any
  /** Props passed on every render. */
  props?: Record<string, any>
  /** Slots passed on every render. */
  slots?: Slots
  /** Element that receives root props. Defaults to the first rendered element. */
  selector?: string
}

export const DEFAULT_SELECTOR = '*:not(style)'

/** Renders the component under test with its base props/slots plus `props`/`slots`. */
export function renderComponent(
  options: ComponentTestOptions,
  props: Record<string, any> = {},
  slots?: Slots,
  themeOverride?: MantineThemeOverride,
  providerProps?: Record<string, any>,
) {
  const result = render(
    () =>
      h(
        options.component,
        { ...options.props, ...props },
        slots || options.slots ? { ...options.slots, ...slots } : undefined,
      ),
    themeOverride,
    providerProps,
  )

  return {
    ...result,
    target: () => result.container.querySelector<HTMLElement>(options.selector || DEFAULT_SELECTOR),
  }
}

/** Renders and flushes, returning the element that receives root props. */
async function renderTarget(
  options: ComponentTestOptions,
  props: Record<string, any> = {},
  themeOverride?: MantineThemeOverride,
) {
  const result = renderComponent(options, props, undefined, themeOverride)
  await flush()
  return result
}

export function itHasClasses(options: ComponentTestOptions, name = 'has static classes') {
  it(name, () => {
    const { classes } = options.component
    expect(typeof classes === 'object' && classes !== null && !Array.isArray(classes)).toBe(true)
  })
}

export function itHasExtend(options: ComponentTestOptions, name = 'has static extend function') {
  it(name, () => {
    expect(typeof options.component.extend).toBe('function')
  })
}

export function itHasStaticVarsResolver(
  options: ComponentTestOptions,
  name = 'has static vars resolver',
) {
  it(name, () => {
    expect(typeof options.component.varsResolver).toBe('function')
  })
}

export function itHasWithProps(
  options: ComponentTestOptions,
  name = 'has static withProps function',
) {
  it(name, () => {
    expect(typeof options.component.withProps).toBe('function')
  })
}

const TestComponent = defineComponent({
  name: 'TestComponent',
  setup(_, { attrs, slots }) {
    return () => h('mark', { 'data-child-prop': '', ...attrs }, slots.default?.())
  },
})

export function itIsPolymorphic(options: ComponentTestOptions, name = 'is polymorphic') {
  it(`${name}: html element`, async () => {
    const { target } = await renderTarget(options, { component: 'a', href: '#test-link' })
    expect(target()!.tagName).toBe('A')
    expect(target()!.getAttribute('href')).toBe('#test-link')
  })

  it(`${name}: Vue component`, async () => {
    const { target } = await renderTarget(options, {
      component: TestComponent,
      'data-parent-prop': '',
    })
    expect(target()!.tagName).toBe('MARK')
    expect(target()!.hasAttribute('data-child-prop')).toBe(true)
    expect(target()!.hasAttribute('data-parent-prop')).toBe(true)
  })
}

export function itRendersChildren(options: ComponentTestOptions, name = 'renders children') {
  it(name, async () => {
    const { container } = renderComponent(options, {}, { default: () => 'test-children' })
    await flush()
    expect(document.body.textContent).toContain('test-children')
    expect(container).toBeTruthy()
  })
}

export function itSupportsClassName(options: ComponentTestOptions, name = 'supports class prop') {
  it(name, async () => {
    const { container } = await renderTarget(options, { class: 'test-class-name' })
    expect(container.querySelector('.test-class-name')).not.toBe(null)
  })

  // A reactive `class` binding is patched on the root without remounting
  it(`${name}: reactive updates`, async () => {
    const active = ref(false)
    const { container } = render(() =>
      h(
        options.component,
        { ...options.props, class: { 'test-reactive-class': active.value } },
        options.slots as any,
      ),
    )
    await flush()
    expect(container.querySelector('.test-reactive-class')).toBe(null)

    active.value = true
    await flush()
    expect(container.querySelector('.test-reactive-class')).not.toBe(null)

    active.value = false
    await flush()
    expect(container.querySelector('.test-reactive-class')).toBe(null)
  })
}

export function itSupportsFocusEvents(
  options: ComponentTestOptions,
  name = 'supports focus events',
) {
  it(name, async () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const { target } = await renderTarget(options, { onFocus, onBlur })

    await fireEvent.focus(target()!)
    expect(onFocus).toHaveBeenCalled()

    await fireEvent.blur(target()!)
    expect(onBlur).toHaveBeenCalled()
  })
}

export function itSupportsHiddenVisible(
  options: ComponentTestOptions,
  name = 'supports hiddenFrom and visibleFrom props',
) {
  it(`${name}: hiddenFrom`, async () => {
    const { container } = await renderTarget(options, { hiddenFrom: 'lg' })
    expect(container.querySelector('.mantine-hidden-from-lg')).not.toBe(null)
  })

  it(`${name}: visibleFrom`, async () => {
    const { container } = await renderTarget(options, { visibleFrom: 'sm' })
    expect(container.querySelector('.mantine-visible-from-sm')).not.toBe(null)
  })
}

export function itSupportsId(options: ComponentTestOptions, name = 'supports id') {
  it(name, async () => {
    await renderTarget(options, { id: 'test-mantine-id' })
    expect(document.querySelector('#test-mantine-id')).not.toBe(null)
  })
}

export function itSupportsLightDarkHidden(
  options: ComponentTestOptions,
  name = 'supports lightHidden and darkHidden props',
) {
  it(`${name}: lightHidden`, async () => {
    const { container } = await renderTarget(options, { lightHidden: true })
    expect(container.querySelector('.mantine-light-hidden')).not.toBe(null)
  })

  it(`${name}: darkHidden`, async () => {
    const { container } = await renderTarget(options, { darkHidden: true })
    expect(container.querySelector('.mantine-dark-hidden')).not.toBe(null)
  })
}

/** `mod` accepts objects and (nested) arrays of objects. */
export function itSupportsMod(options: ComponentTestOptions, name = 'supports mod') {
  it(`${name}: object`, async () => {
    const { target } = await renderTarget(options, { mod: { test: true, test2: false } })
    expect(target()!.hasAttribute('data-test')).toBe(true)
    expect(target()!.hasAttribute('data-test2')).toBe(false)
  })

  it(`${name}: array`, async () => {
    const { target } = await renderTarget(options, { mod: [{ test: true }, { test2: true }] })
    expect(target()!.hasAttribute('data-test')).toBe(true)
    expect(target()!.hasAttribute('data-test2')).toBe(true)
  })

  it(`${name}: nested array`, async () => {
    const { target } = await renderTarget(options, {
      mod: [{ test: 'value' }, [{ test2: true }, undefined]],
    })
    expect(target()!.getAttribute('data-test')).toBe('value')
    expect(target()!.hasAttribute('data-test2')).toBe(true)
  })
}

export function itSupportsOthers(
  options: ComponentTestOptions,
  name = 'supports ...others attributes',
) {
  it(name, async () => {
    const { container } = await renderTarget(options, { 'data-test-attribute': '' })
    expect(container.querySelector('[data-test-attribute]')).not.toBe(null)
  })
}

/**
 * Undeclared attributes stay in `attrs`, outside of theme `defaultProps` resolution, so this
 * checks a prop every component resolves through
 * `useProps`: `classNames` (or `variant` for components without Styles API selectors).
 */
export function itSupportsProviderDefaultProps(
  options: ComponentTestOptions & {
    providerName: string
    stylesApiSelectors?: string[]
    /** Custom default props and assertion, for components that render no styles API parts */
    providerDefaultProps?: {
      props: Record<string, any>
      /** Reads the value the default props should produce */
      read: (container: Element) => unknown
      expected: unknown
    }
  },
  name = 'supports default props on MantineProvider',
) {
  const custom = options.providerDefaultProps
  if (custom) {
    it(name, async () => {
      const { container } = await renderTarget(
        options,
        {},
        { components: { [options.providerName]: { defaultProps: custom.props } } },
      )
      expect(custom.read(container)).toEqual(custom.expected)
    })
    return
  }

  it(name, async () => {
    const selector = options.stylesApiSelectors?.[0]
    const defaultProps = selector
      ? { classNames: { [selector]: 'test-provider-default-class' } }
      : { variant: '__provider-variant' }

    const { container } = await renderTarget(
      options,
      {},
      { components: { [options.providerName]: { defaultProps } } },
    )

    const query = selector ? '.test-provider-default-class' : '[data-variant="__provider-variant"]'
    expect(container.querySelector(query) ?? document.querySelector(query)).not.toBe(null)
  })
}

/**
 * A template ref resolves to the component instance, so
 * Mantine Vue components hand their root node to the `rootRef` prop instead.
 */
export function itSupportsRef(
  options: ComponentTestOptions & { refType: any; refProp?: string },
  name = 'supports rootRef',
) {
  it(name, async () => {
    const elementRef = ref<any>(null)
    await renderTarget(options, { [options.refProp || 'rootRef']: elementRef })
    expect(elementRef.value).toBeInstanceOf(options.refType)
  })

  // A function ref is the form templates use (`:root-ref="(el) => ..."`)
  it(`${name}: callback`, async () => {
    const received: unknown[] = []
    await renderTarget(options, {
      [options.refProp || 'rootRef']: (node: unknown) => received.push(node),
    })
    expect(received.at(-1)).toBeInstanceOf(options.refType)
  })
}

/** `rootRef` receives the element of the selected polymorphic root. */
export function itPassesRootRefToPolymorphicRoot(
  options: ComponentTestOptions,
  name = 'passes rootRef to the polymorphic root',
) {
  it(name, async () => {
    const elementRef = ref<any>(null)
    await renderTarget(options, { component: 'a', href: '#test-link', rootRef: elementRef })
    expect(elementRef.value).toBeInstanceOf(HTMLAnchorElement)
  })
}

/**
 * Mantine props are consumed by the component and never become DOM attributes.
 * Styles API props are only checked on Styles API components (`classes`), and `unstyled` only
 * on components that accept it: compound parts read it from their parent.
 */
export function itDoesNotLeakMantineProps(
  options: ComponentTestOptions & { classes?: boolean; compound?: boolean },
  name = 'does not forward Mantine props as DOM attributes',
) {
  it(name, async () => {
    const props: Record<string, any> = {}
    const checked = ['vars', 'rootref', 'component']

    if (options.classes !== false) {
      Object.assign(props, { classNames: {}, styles: {} })
      checked.push('classnames', 'styles')

      if (!options.compound) {
        props.unstyled = false
        checked.push('unstyled')
      }
    }

    const { target } = await renderTarget(options, props)
    expect(checked.filter((attribute) => target()!.hasAttribute(attribute))).toEqual([])
  })
}

export function itSupportsSize(options: ComponentTestOptions, name = 'supports size') {
  it(name, async () => {
    const { target, rerender } = await renderTarget(options, { size: '__test-size' })
    expect(target()!.getAttribute('data-size')).toBe('__test-size')

    await rerender(() =>
      h(options.component, { ...options.props, size: '5rem' }, options.slots as any),
    )
    expect(target()!.hasAttribute('data-size')).toBe(false)
  })
}

/**
 * The `style` attribute accepts objects, strings and arrays.
 */
export function itSupportsStyle(options: ComponentTestOptions, name = 'supports style') {
  it(`${name}: object`, async () => {
    const { target } = await renderTarget(options, { style: { color: 'rgb(250, 128, 114)' } })
    expectStyle(target(), { color: 'rgb(250, 128, 114)' })
  })

  it(`${name}: string`, async () => {
    const { target } = await renderTarget(options, { style: 'color: rgb(250, 128, 114)' })
    expectStyle(target(), { color: 'rgb(250, 128, 114)' })
  })

  it(`${name}: array of objects`, async () => {
    const { target } = await renderTarget(options, {
      style: [{ color: 'rgb(250, 128, 114)' }, { background: 'olive' }],
    })
    expectStyle(target(), { color: 'rgb(250, 128, 114)', backgroundColor: 'olive' })
  })
}

export function itSupportsVariant(options: ComponentTestOptions, name = 'supports variant') {
  it(name, async () => {
    const { target } = await renderTarget(options, { variant: '__test-variant' })
    expect(target()!.getAttribute('data-variant')).toBe('__test-variant')
  })
}

export function itThrowsContextError(
  options: ComponentTestOptions & { error: string },
  name = 'throws error when rendered outside of context',
) {
  it(name, () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => renderComponent(options)).toThrow(options.error)
    warn.mockRestore()
  })
}

const randomNumber = (min = 10, max = 100) => Math.floor(Math.random() * (max - min + 1) + min)

const getTestObjectClassNames = (selectors: string[]) =>
  selectors.reduce<Record<string, string>>((acc, selector) => {
    acc[selector] = `test-${selector}`
    return acc
  }, {})

/**
 * Attributes are not part of `props`, so function forms are resolved from the theme only.
 */
const getTestFunctionClassNames = (selectors: string[]) => (theme: any, props: any) =>
  selectors.reduce<Record<string, string>>((acc, selector) => {
    acc[selector] = `test-${typeof props === 'object' ? 'props' : 'no-props'}-${
      theme === undefined ? Math.random() : theme.defaultRadius
    }-${selector}`
    return acc
  }, {})

const getTestFunctionStyles = (selectors: string[]) => (theme: any) =>
  selectors.reduce<Record<string, Record<string, string>>>((acc, selector) => {
    acc[selector] = { outlineColor: 'rgb(250, 128, 114)', fontSize: theme.fontSizes.xl }
    return acc
  }, {})

export interface StylesApiOptions extends ComponentTestOptions {
  selectors: string[]
  providerName: string
  providerStylesApi?: boolean
  compound?: boolean
  attributes?: boolean
}

export function itSupportsStylesApi(options: StylesApiOptions, name = 'supports styles api') {
  const query = (container: HTMLElement, selector: string) =>
    container.querySelector(selector) ?? document.querySelector(selector)

  const expectSelectors = (
    container: HTMLElement,
    getSelector: (selector: string) => string,
    label = (selector: string) => `.mantine-${options.providerName}-${selector}`,
  ) => {
    const missing = options.selectors
      .filter((selector) => query(container, getSelector(selector)) === null)
      .map(label)
    expect(missing).toEqual([])
  }

  if (!options.compound && options.attributes) {
    it(`${name}: attributes`, async () => {
      const attributes = options.selectors.reduce<Record<string, Record<string, string>>>(
        (acc, selector) => {
          acc[selector] = { 'data-test-id': selector }
          return acc
        },
        {},
      )

      const { container } = await renderTarget(options, { attributes })
      expectSelectors(
        container,
        (selector) => `[data-test-id="${selector}"]`,
        (selector) => `[data-test-id="${selector}"]`,
      )
    })
  }

  it(`${name}: classNames (inline object)`, async () => {
    const classNames = getTestObjectClassNames(options.selectors)
    const { container } = await renderTarget(options, { classNames })
    expectSelectors(container, (selector) => `.${classNames[selector]}`)
  })

  if (!options.compound) {
    it(`${name}: classNames (inline function)`, async () => {
      const classNames = getTestFunctionClassNames(options.selectors)
      const { container } = await renderTarget(options, { classNames })
      const expected = classNames(DEFAULT_THEME, {})
      expectSelectors(container, (selector) => `.${expected[selector]}`)
    })
  }

  it(`${name}: styles (inline object)`, async () => {
    const classNames = getTestObjectClassNames(options.selectors)
    const styles = options.selectors.reduce<Record<string, Record<string, string>>>(
      (acc, selector) => {
        acc[selector] = { fontSize: `${randomNumber()}px` }
        return acc
      },
      {},
    )

    const { container } = await renderTarget(options, { classNames, styles })
    options.selectors.forEach((selector) => {
      expectStyle(query(container, `.${classNames[selector]}`), styles[selector])
    })
  })

  if (!options.compound) {
    it(`${name}: styles (inline function)`, async () => {
      const classNames = getTestObjectClassNames(options.selectors)
      const styles = getTestFunctionStyles(options.selectors)
      const { container } = await renderTarget(options, { classNames, styles })
      const expected = styles(DEFAULT_THEME)
      options.selectors.forEach((selector) => {
        expectStyle(query(container, `.${classNames[selector]}`), expected[selector])
      })
    })
  }

  it(`${name}: static classNames (default)`, async () => {
    const { container } = await renderTarget(options)
    expectSelectors(container, (selector) => `.mantine-${options.providerName}-${selector}`)
  })

  if (options.providerStylesApi !== false) {
    it(`${name}: classNames (MantineProvider object)`, async () => {
      const classNames = getTestObjectClassNames(options.selectors)
      const { container } = await renderTarget(
        options,
        {},
        { components: { [options.providerName]: { classNames } } },
      )
      expectSelectors(container, (selector) => `.${classNames[selector]}`)
    })

    it(`${name}: classNames (MantineProvider function)`, async () => {
      const classNames = getTestFunctionClassNames(options.selectors)
      const { container } = await renderTarget(
        options,
        {},
        { components: { [options.providerName]: { classNames: classNames as any } } },
      )
      const expected = classNames(DEFAULT_THEME, {})
      expectSelectors(container, (selector) => `.${expected[selector]}`)
    })

    it(`${name}: styles (MantineProvider object)`, async () => {
      const classNames = getTestObjectClassNames(options.selectors)
      const styles = options.selectors.reduce<Record<string, Record<string, string>>>(
        (acc, selector) => {
          acc[selector] = { fontSize: `${randomNumber()}px` }
          return acc
        },
        {},
      )

      const { container } = await renderTarget(
        options,
        {},
        { components: { [options.providerName]: { styles, classNames } } },
      )
      options.selectors.forEach((selector) => {
        expectStyle(query(container, `.${classNames[selector]}`), styles[selector])
      })
    })

    it(`${name}: styles (MantineProvider function)`, async () => {
      const classNames = getTestObjectClassNames(options.selectors)
      const styles = getTestFunctionStyles(options.selectors)
      const { container } = await renderTarget(
        options,
        {},
        { components: { [options.providerName]: { styles: styles as any, classNames } } },
      )
      const expected = styles(DEFAULT_THEME)
      options.selectors.forEach((selector) => {
        expectStyle(query(container, `.${classNames[selector]}`), expected[selector])
      })
    })

    it(`${name}: static classNames (MantineProvider)`, async () => {
      const result = renderComponent(options, {}, undefined, undefined, {
        classNamesPrefix: 'test',
      })
      await flush()
      expectSelectors(
        result.container,
        (selector) => `.test-${options.providerName}-${selector}`,
        (selector) => `.test-${options.providerName}-${selector}`,
      )
    })
  }
}
