import { describe, expect, it } from 'vitest'
import {
  itHasClasses,
  itHasExtend,
  itHasStaticVarsResolver,
  itHasWithProps,
  itDoesNotLeakMantineProps,
  itIsPolymorphic,
  itPassesRootRefToPolymorphicRoot,
  itRendersChildren,
  itSupportsClassName,
  itSupportsHiddenVisible,
  itSupportsId,
  itSupportsLightDarkHidden,
  itSupportsMod,
  itSupportsOthers,
  itSupportsProviderDefaultProps,
  itSupportsRef,
  itSupportsSize,
  itSupportsStyle,
  itSupportsStylesApi,
  itSupportsVariant,
  type ComponentTestOptions,
} from './shared'
import {
  itSupportsBackgroundProps,
  itSupportsColorsProps,
  itSupportsFontsProps,
  itSupportsMarginsProps,
  itSupportsPaddingsProps,
  itSupportsPositionProps,
  itSupportsSizeProps,
} from './style-props'

export interface SystemPropsOptions extends ComponentTestOptions {
  mod?: boolean
  classes?: boolean
  varsResolver?: boolean
  withProps?: boolean
  styleProps?: boolean
  polymorphic?: boolean
  children?: boolean
  extend?: boolean
  variant?: boolean
  id?: boolean
  size?: boolean
  /**
   * The component's Vue `name` option, which is also its key in `theme.components` and in
   * static class names (`.mantine-{name}-{selector}`).
   */
  displayName?: string
  /** Element type passed to the `rootRef` prop. `null` skips the rootRef test. */
  refType?: any
  refProp?: string
  /**
   * Theme key used for default props; `null` skips the test. Defaults to `displayName`.
   */
  providerName?: string | null
  /** Custom default props and assertion for the MantineProvider default props check */
  providerDefaultProps?: {
    props: Record<string, any>
    /** Reads the value the default props should produce */
    read: (container: Element) => unknown
    expected: unknown
  }
  stylesApiName?: string
  stylesApiSelectors?: string[]
  polymorphicSelector?: string
  variantSelector?: string
  sizeSelector?: string
  providerStylesApi?: boolean
  compound?: boolean
  /**
   * Checks the Styles API `attributes` prop. Off by default: most components do not
   * forward it yet.
   */
  attributes?: boolean
}

const defaultOptions: Partial<SystemPropsOptions> = {
  mod: true,
  styleProps: true,
  classes: true,
  withProps: true,
  extend: true,
  variant: true,
  id: true,
  size: true,
  attributes: false,
}

/** Shared behavior of every Mantine component that renders `Box` at its root. */
export function itSupportsSystemProps(_options: SystemPropsOptions) {
  const options = { ...defaultOptions, ..._options } as SystemPropsOptions

  describe('supports system properties', () => {
    const providerName =
      options.providerName === null ? null : options.providerName || options.displayName
    const stylesApiName = options.stylesApiName || providerName || options.displayName

    itSupportsClassName(options)
    itSupportsHiddenVisible(options)
    itSupportsLightDarkHidden(options)
    itSupportsStyle(options)
    itSupportsOthers(options)

    if (options.refType !== null) {
      itSupportsRef({ ...options, refType: options.refType || HTMLElement })
    }

    if (options.polymorphic) {
      itIsPolymorphic({ ...options, selector: options.polymorphicSelector || options.selector })

      if (options.refType !== null) {
        itPassesRootRefToPolymorphicRoot(options)
      }
    }

    itDoesNotLeakMantineProps(options)

    if (options.children) {
      itRendersChildren(options)
    }

    if (typeof providerName === 'string') {
      itSupportsProviderDefaultProps({ ...options, providerName })
    }

    if (options.styleProps) {
      itSupportsMarginsProps(options)
      itSupportsPaddingsProps(options)
      itSupportsColorsProps(options)
      itSupportsFontsProps(options)
      itSupportsSizeProps(options)
      itSupportsBackgroundProps(options)
      itSupportsPositionProps(options)
    }

    if (options.variant) {
      itSupportsVariant({ ...options, selector: options.variantSelector || options.selector })
    }

    if (options.size) {
      itSupportsSize({ ...options, selector: options.sizeSelector || options.selector })
    }

    if (options.mod) {
      itSupportsMod({ ...options, selector: options.sizeSelector || options.selector })
    }

    if (Array.isArray(options.stylesApiSelectors) && stylesApiName) {
      itSupportsStylesApi({
        ...options,
        selectors: options.stylesApiSelectors,
        providerName: stylesApiName,
      })
    }

    if (options.extend) {
      itHasExtend(options)
    }

    if (options.classes) {
      itHasClasses(options)
    }

    if (options.varsResolver) {
      itHasStaticVarsResolver(options)
    }

    if (options.withProps) {
      itHasWithProps(options)
    }

    if (options.id) {
      itSupportsId(options)
    }

    if (options.displayName) {
      it('has correct name', () => {
        expect(options.component.name).toBe(options.displayName)
      })
    }
  })
}
