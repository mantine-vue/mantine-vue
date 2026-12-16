import { defineComponent, h } from 'vue'
import { omitAttrs, useProps, withStaticApi } from '../../core'
import { useDrawerContext } from './Drawer.context'
import classes from './Drawer.module.css'

/**
 * Builds one of the compound parts of `Drawer` – `Drawer.Body`, `Drawer.Header` and so
 * on.
 *
 * Deliberately a factory rather than six near-identical SFCs: every part does exactly
 * the same thing, differing only in the `ModalBase` component it wraps and the Styles
 * API selector it reads. The same reasoning applies to `create-app-shell-component` and
 * `create-modal-compound-component`.
 */
export function createDrawerCompoundComponent(
  name: string,
  Base: any,
  selector: string,
  extra?: (ctx: any) => Record<string, any>,
) {
  const component = defineComponent({
    name,
    inheritAttrs: false,
    props: {
      visible: { type: Boolean, default: undefined },
      transitionProps: Object,
      __hidden: Boolean,
    },
    setup(props, { attrs, slots }) {
      const ctx = useDrawerContext()
      // Theme `defaultProps` of the part apply like on any other component.
      const resolved = useProps(name, null, attrs as Record<string, any>)

      return () =>
        h(
          Base,
          {
            ...omitAttrs(resolved, ['classNames', 'styles']),
            ...props,
            ...ctx.getStyles(selector, {
              className: attrs.class,
              style: attrs.style,
              classNames: resolved.classNames,
              styles: resolved.styles,
              props: resolved,
            }),
            ...extra?.(ctx),
          },
          slots,
        )
    },
  })

  return withStaticApi(component, { classes })
}
