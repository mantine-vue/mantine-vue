<script lang="ts">
import type { CSSProperties, VNode } from 'vue'
import type { SplitterPaneSize, UseSplitterPanel } from '@mantine-vue/hooks'
import { rem } from '@mantine-vue/utils'
import { createVarsResolver, getThemeColor } from '../../core'

const defaultProps = {
  orientation: 'horizontal',
  lineSize: 2,
  withHandle: true,
  resetOnDoubleClick: true,
  step: 1,
  shiftStep: 10,
} as const

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((theme, { lineSize, handleColor }) => ({
  root: {
    '--splitter-line-size': rem(lineSize),
    '--splitter-handle-color': handleColor ? getThemeColor(handleColor, theme) : undefined,
  },
}))

/**
 * `v-for` and conditionals wrap children in fragments, whose `type` is a symbol. They
 * have to be unwrapped so the panes can be counted and indexed.
 */
function flattenChildren(children: VNode[]): VNode[] {
  return children.flatMap((child) =>
    typeof child.type === 'symbol' && Array.isArray(child.children)
      ? flattenChildren(child.children as VNode[])
      : [child],
  )
}

/** Values written as static template attributes arrive as strings, `default-size="50"` is a number. */
function parsePaneSize(size: unknown): SplitterPaneSize | undefined {
  if (size === undefined || size === null || size === '') {
    return undefined
  }
  return Number.isNaN(Number(size)) ? (size as SplitterPaneSize) : Number(size)
}

/** Pane configuration is read from vnodes, before props are normalized by the pane itself. */
function getPanel(child: VNode): UseSplitterPanel {
  const props = (child.props ?? {}) as Record<string, any>
  return {
    defaultSize: parsePaneSize(props.defaultSize ?? props['default-size']) ?? 0,
    min: parsePaneSize(props.min),
    max: parsePaneSize(props.max),
    collapsible: props.collapsible === '' || !!props.collapsible,
    collapseThreshold: parsePaneSize(props.collapseThreshold ?? props['collapse-threshold']),
  }
}

const FIXED_SIZE_RE = /^-?[\d.]+(px|rem)$/

/**
 * The splitter drives the layout through flex styles, so panes share the row. When any size is
 * fixed, flexible panes grow into the space that is left by the fixed ones.
 */
function getPaneFlexStyle(size: SplitterPaneSize, pixelMode: boolean): CSSProperties {
  const magnitude = typeof size === 'number' ? size : parseFloat(size)

  if (!pixelMode) {
    return { flexBasis: `${magnitude}%` }
  }

  if (typeof size === 'string' && FIXED_SIZE_RE.test(size)) {
    return { flexGrow: 0, flexShrink: 1, flexBasis: size }
  }

  return { flexGrow: magnitude, flexShrink: 1, flexBasis: '0px' }
}

export { defaultProps, varsResolver, flattenChildren }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { ref, cloneVNode, computed, h, shallowRef, useAttrs, type VNodeChild } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, resolveNode, useDirection, useProps, useReactiveSlots, useStyles } from '../../core'
import { GripHorizontalIcon, GripVerticalIcon } from './GripIcon'
import { provideSplitterContext } from './Splitter.context'
import { useSplitter } from './use-splitter'
import type { SplitterEmits, SplitterOwnProps, SplitterSlots } from './Splitter.types'
import classes from './Splitter.module.css'

defineOptions({
  name: 'Splitter',
  inheritAttrs: false,
})

/**
 * Intentionally undefined to preserve downstream defaults.
 */
const rawProps = withDefaults(defineProps<SplitterOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  withHandle: undefined,
  getHandleProps: undefined,
  resetOnDoubleClick: undefined,
  handleIcon: undefined,
  unstyled: false,
})

defineSlots<SplitterSlots>()

const emit = defineEmits<SplitterEmits>()

const slots = useReactiveSlots()
const attrs = useAttrs()
const props = useProps('Splitter', defaultProps, rawProps)

const { dir } = useDirection()

/**
 * The pane configuration lives on the children, so it can only be read from their
 * vnodes. This is refreshed on every render, before the handles are built.
 */
const paneChildren = shallowRef<VNode[]>([])

const panels = computed(() => paneChildren.value.map(getPanel))

const splitter = useSplitter({
  panels: () => panels.value,
  orientation: () => props.orientation ?? 'horizontal',
  sizes: () => props.sizes,
  onSizeChange: (sizes) => {
    emit('update:sizes', sizes)
    emit('size-change', sizes)
  },
  onResizeStart: (index) => emit('resize-start', index),
  onResizeEnd: (index, sizes) => emit('resize-end', index, sizes),
  onCollapseChange: (index, collapsed) => emit('collapse-change', index, collapsed),
  redistribute: () => props.redistribute,
  step: () => props.step,
  shiftStep: () => props.shiftStep,
  dir: () => dir.value,
  resetOnDoubleClick: () => props.resetOnDoubleClick ?? true,
})

assignRef(props.splitterRef, splitter)

const getStyles = useStyles({
  name: 'Splitter',
  props,
  classes,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  unstyled: props.unstyled,
  varsResolver,
})

provideSplitterContext({
  getStyles,
  get sizes() {
    return splitter.sizes
  },
  get collapsed() {
    return splitter.collapsed
  },
  get orientation() {
    return props.orientation ?? 'horizontal'
  },
  getPaneStyle: (index) => getPaneFlexStyle(splitter.sizes[index] ?? 0, splitter.pixelMode),
})

const rootStyles = computed(() =>
  getStyles('root', { className: attrs.class, style: attrs.style as any }),
)

const rootMod = computed(() => [{ orientation: props.orientation }, props.mod])

/**
 * Rendered through `<component :is>`: the panes have to be cloned with their index
 * injected and a handle interleaved between each pair, which is not expressible in a
 * template. It stays part of this component's render, so reactivity is unaffected.
 */
const renderItems = (): VNodeChild => {
  paneChildren.value = flattenChildren((slots.default?.() ?? []) as VNode[])

  const items: VNode[] = []

  paneChildren.value.forEach((child, index) => {
    // A handle goes before every pane except the first.
    if (index > 0) {
      const handleIndex = index - 1
      const {
        class: handleClass,
        style: handleStyle,
        mod: handleMod,
        withHandle: handleWithHandle = props.withHandle,
        disabled,
        onKeydown,
        onDblclick,
        tabindex,
        tabIndex,
        ...handleOthers
      } = props.getHandleProps?.(handleIndex) || {}
      const handleProps = splitter.getHandleProps(handleIndex, disabled)

      items.push(
        h(
          Box,
          {
            key: `handle-${handleIndex}`,
            ...getStyles('handle', { className: handleClass, style: handleStyle }),
            mod: handleMod,
            ...handleOthers,
            ...handleProps,
            tabindex: disabled ? -1 : (tabindex ?? tabIndex ?? handleProps.tabindex),
            onKeydown: (event: KeyboardEvent) => {
              onKeydown?.(event)
              handleProps.onKeydown(event)
            },
            onDblclick: (event: MouseEvent) => {
              onDblclick?.(event)
              handleProps.onDblclick(event)
            },
          },
          () =>
            handleWithHandle
              ? h(
                  'div',
                  {
                    ...getStyles('thumb'),
                    'data-orientation': props.orientation,
                    'data-active': splitter.activeHandle === handleIndex || undefined,
                  },
                  [
                    props.handleIcon !== undefined || slots.handleIcon
                      ? resolveNode(props.handleIcon, slots.handleIcon)
                      : // The grip runs across the handle, so it is perpendicular to it.
                        h(props.orientation === 'vertical' ? GripHorizontalIcon : GripVerticalIcon),
                  ],
                )
              : undefined,
        ),
      )
    }

    items.push(cloneVNode(child, { key: child.key ?? `pane-${index}`, __index: index }, true))
  })

  return items
}

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ ...splitter, rootElement })
</script>

<template>
  <Box
    :rootRef="setRootRef"
    :ref="splitter.setContainer"
    v-bind="{ ...attrs, ...rootStyles }"
    :mod="rootMod"
  >
    <component :is="renderItems" />
  </Box>
</template>
