import { defineComponent, h } from 'vue'
import { omitAttrs, useProps, withStaticApi } from '../../core'
import { useModalContext } from './Modal.context'
import classes from './Modal.module.css'

/**
 * Builds one of the compound parts of `Modal` – `Modal.Body`, `Modal.Header` and so
 * on.
 *
 * Deliberately a factory rather than six near-identical SFCs: every part does exactly
 * the same thing, differing only in the `ModalBase` component it wraps and the Styles
 * API selector it reads. The same reasoning applies to `create-app-shell-component` and
 * `create-drawer-compound-component`.
 */
export function createModalCompoundComponent(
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
      const ctx = useModalContext()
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
