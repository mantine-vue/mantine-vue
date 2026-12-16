import { defineComponent, h, type PropType } from 'vue'
import { useId } from '@mantine-vue/hooks'
import { Box, useProps, withStaticApi } from '../../core'
import { useAppShellContext } from './AppShell.context'
import classes from './AppShell.module.css'
import { AppShellResizeHandle } from './AppShellResizeHandle/AppShellResizeHandle'

export function createAppShellComponent(
  name: string,
  selector: 'header' | 'footer' | 'navbar' | 'aside',
  component: string,
) {
  const result = defineComponent({
    name,
    inheritAttrs: false,
    props: {
      withBorder: { type: Boolean, default: undefined },
      zIndex: { type: [String, Number] as PropType<string | number>, default: undefined },
      mod: { type: [Object, Array] as PropType<any>, default: undefined },
      classNames: { type: [Object, Function], default: undefined },
      styles: { type: [Object, Function], default: undefined },
    },
    setup(rawProps, { attrs, slots }) {
      const props = useProps(name, null, rawProps)
      const ctx = useAppShellContext()
      const sectionId = useId(attrs.id as string | undefined)
      return () => {
        if (ctx.disabled) return null
        const styles = ctx.getStyles(selector, {
          className: attrs.class,
          style: attrs.style,
          classNames: props.classNames,
          styles: props.styles,
        })
        const isResizable = ctx.resize?.[selector].enabled ?? false
        // `innerHTML` would replace the resize handle, so it is rendered in a wrapper instead
        const { innerHTML, ...rootAttrs } = attrs
        const html = isResizable ? innerHTML : undefined
        return h(
          Box,
          {
            ...(isResizable ? rootAttrs : attrs),
            ...styles,
            component,
            mod: [{ withBorder: props.withBorder ?? ctx.withBorder }, props.mod],
            style: [
              styles.style,
              {
                [`--app-shell-${selector}-z-index`]:
                  selector === 'navbar' || selector === 'aside'
                    ? `calc(${props.zIndex ?? ctx.zIndex} + 1)`
                    : String(props.zIndex ?? ctx.zIndex),
              },
              attrs.style,
            ],
            ...(isResizable ? { id: sectionId.value } : {}),
          },
          () => [
            html !== undefined && html !== null
              ? h('div', { style: { display: 'contents' }, innerHTML: html })
              : slots.default?.(),
            isResizable
              ? h(AppShellResizeHandle, { section: selector, sectionId: sectionId.value })
              : null,
          ],
        )
      }
    },
  })
  return withStaticApi(result, { classes })
}
