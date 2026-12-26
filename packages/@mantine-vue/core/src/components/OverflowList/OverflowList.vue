<script lang="ts">
import { createVarsResolver, getSpacing } from '../../core'

const defaultProps = { maxRows: 1, maxVisibleItems: Infinity } as const

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((_, { gap }) => ({
  root: { '--ol-gap': getSpacing(gap) },
}))

/**
 * A cheap identity for the data array. Object items fall back to their index, so a
 * re-measure is only triggered when the shape of the list actually changes.
 */
function getDataSignature(data: any[], getItemKey?: (item: any, index: number) => PropertyKey) {
  return data
    .map((item, index) =>
      getItemKey
        ? getItemKey(item, index)
        : item !== null && (typeof item === 'object' || typeof item === 'function')
          ? index
          : String(item),
    )
    .join(' ')
}

/** Component refs resolve to instances, not elements; the measurements need the element. */
function getEl(value: any): HTMLElement | null {
  if (!value) {
    return null
  }

  return (value.$el ?? value) as HTMLElement | null
}

function getContainerSize(element: HTMLElement) {
  const { width, height } = element.getBoundingClientRect()
  const style = getComputedStyle(element)
  const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0)
  const bordersAndScrollbar = element.offsetWidth - element.clientWidth

  return { width: width - bordersAndScrollbar - padding, height, gap: style.columnGap }
}

export { defaultProps, varsResolver, getDataSignature, getEl, getContainerSize }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import {
  cloneVNode,
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  useAttrs,
  watch,
  type VNode,
  type VNodeChild,
} from 'vue'
import { assignRef, useWindowEvent } from '@mantine-vue/hooks'
import { Box, useProps, useReactiveSlots, useStyles } from '../../core'
import { getRowPositionsData } from './get-row-position-data'
import type { OverflowListOwnProps, OverflowListSlots } from './OverflowList.types'
import classes from './OverflowList.module.css'

defineOptions({
  name: 'OverflowList',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<OverflowListOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  collapseFrom: 'end',
  unstyled: false,
})

defineSlots<OverflowListSlots>()

const attrs = useAttrs()
const slots = useReactiveSlots()
const props = useProps('OverflowList', defaultProps, rawProps)

const rootRef = ref<any>(null)
const overflowRef = ref<any>(null)

const visibleCount = ref(props.data.length)
const subtractCount = ref(0)

/**
 * Measuring needs every item rendered, so the list goes through two extra render passes
 * before settling back on `normal`.
 */
const phase = ref<'normal' | 'measuring' | 'measuring-overflow-indicator'>('measuring')

const maxRows = computed(() => props.maxRows ?? defaultProps.maxRows)
const maxVisibleItems = computed(() => props.maxVisibleItems ?? defaultProps.maxVisibleItems)
const finalVisibleCount = computed(() => Math.max(0, visibleCount.value - subtractCount.value))
const isCollapseStart = computed(() => props.collapseFrom === 'start')

const getStyles = useStyles({
  name: 'OverflowList',
  props,
  classes,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

/** Lays the widths out row by row and reports whether they stay within `maxRows`. */
function fitsInRows(widths: number[], containerWidth: number, columnGap: number, startIndex = 0) {
  let rows = 1
  let rowWidth = 0

  for (let index = startIndex; index < widths.length; index += 1) {
    const width = widths[index]
    const needed = rowWidth > 0 ? width + columnGap : width

    if (rowWidth + needed > containerWidth && rowWidth > 0) {
      rows += 1

      if (rows > maxRows.value) {
        return false
      }

      rowWidth = width
    } else {
      rowWidth += needed
    }
  }

  return true
}

function countVisibleItems() {
  const container = getEl(rootRef.value)
  const overflow = getEl(overflowRef.value)
  const rowData = getRowPositionsData(container, overflow)

  if (!rowData || !container) {
    return
  }

  // Collapsing from the start means counting backwards from the last item.
  if (isCollapseStart.value) {
    const containerWidth = container.getBoundingClientRect().width
    const gap = parseFloat(getComputedStyle(container).columnGap) || 0
    const widths = rowData.children.map((child) => child.getBoundingClientRect().width)
    let count = 0

    for (let index = widths.length - 1; index >= 0; index -= 1) {
      if (!fitsInRows(widths, containerWidth, gap, index)) {
        break
      }

      count = widths.length - index
    }

    visibleCount.value = Math.min(count, maxVisibleItems.value)
    return
  }

  // A single item has no row structure to measure, so it either fits or it does not.
  if (props.data.length === 1) {
    const item = rowData.itemsSizesMap[rowData.rowPositions[0]].elements.values().next().value
    visibleCount.value =
      (item?.getBoundingClientRect().width ?? 0) > container.getBoundingClientRect().width ? 0 : 1
    return
  }

  visibleCount.value = Math.min(
    rowData.rowPositions
      .slice(0, maxRows.value)
      .reduce((count, position) => count + rowData.itemsSizesMap[position].elements.size, 0),
    maxVisibleItems.value,
  )
}

/**
 * The indicator itself takes space, so adding it can push another item out. Returns
 * `true` when one more item had to be hidden, in which case it has to run again.
 */
function updateOverflowIndicator() {
  const container = getEl(rootRef.value)
  const overflow = getEl(overflowRef.value)

  if (!overflow || !container) {
    return false
  }

  const rowData = getRowPositionsData(container, overflow)

  if (!rowData) {
    return false
  }

  if (isCollapseStart.value) {
    const containerWidth = container.getBoundingClientRect().width
    const gap = parseFloat(getComputedStyle(container).columnGap) || 0
    const widths = [
      overflow.getBoundingClientRect().width,
      ...rowData.children.map((child) => child.getBoundingClientRect().width),
    ]

    if (!fitsInRows(widths, containerWidth, gap)) {
      subtractCount.value += 1
      return true
    }

    return false
  }

  const rect = overflow.getBoundingClientRect()
  const lastRow = rowData.itemsSizesMap[rowData.rowPositions[rowData.rowPositions.length - 1]]

  // The indicator has wrapped past the last allowed row.
  if (rect.top + rect.height / 2 > lastRow.bottom) {
    subtractCount.value += 1
    return true
  }

  return false
}

// Cancellation token: each new measure() call increments this; stale async runs bail out
// when they detect a newer token, preventing races from rapid resizes or data changes.
let measureToken = 0
let observer: ResizeObserver | undefined
let observeFrame = 0
let settledGap: string | null = null

function stopObserving() {
  cancelAnimationFrame(observeFrame)
  observer?.disconnect()
  observer = undefined
}

/**
 * Measures the list again when the container or one of the settled items is resized. All
 * passes run in microtasks, so a resize is fully handled before the browser paints.
 */
function startObserving(resizing: boolean) {
  const root = getEl(rootRef.value)

  if (!root || typeof ResizeObserver === 'undefined') {
    return
  }

  const settled = getContainerSize(root)
  const itemWidths = new Map(
    Array.from(root.children, (item) => [item, item.getBoundingClientRect().width] as const),
  )
  const currentObserver = new ResizeObserver((entries) => {
    const current = getContainerSize(root)
    const itemsChanged = entries.some(
      ({ target }) =>
        target !== root && target.getBoundingClientRect().width !== itemWidths.get(target),
    )

    if (
      itemsChanged ||
      current.width !== settled.width ||
      current.height !== settled.height ||
      current.gap !== settled.gap
    ) {
      measure({ resizing: true })
    }
  })
  observer = currentObserver

  const observe = () => {
    currentObserver.observe(root)
    itemWidths.forEach((_, item) => currentObserver.observe(item, { box: 'border-box' }))
  }

  // Observing elements while a resize notification is being delivered makes browsers report
  // "ResizeObserver loop completed with undelivered notifications".
  if (resizing) {
    observeFrame = requestAnimationFrame(observe)
  } else {
    observe()
  }
}

async function measure({ reset = false, resizing = false } = {}) {
  const token = ++measureToken
  stopObserving()
  phase.value = 'measuring'
  subtractCount.value = 0

  if (reset) {
    visibleCount.value = props.data.length
  }

  await nextTick()

  if (token !== measureToken) {
    return
  }

  countVisibleItems()
  phase.value = 'measuring-overflow-indicator'
  await nextTick()

  if (token !== measureToken) {
    return
  }

  while (updateOverflowIndicator()) {
    await nextTick()

    if (token !== measureToken) {
      return
    }
  }

  const root = getEl(rootRef.value)
  settledGap = root ? getContainerSize(root).gap : null
  phase.value = 'normal'
  await nextTick()

  if (token === measureToken) {
    startObserving(resizing)
  }
}

/** A gap change does not resize the container, so observers do not report it. */
function checkGap() {
  const root = getEl(rootRef.value)

  if (
    phase.value === 'normal' &&
    root &&
    settledGap !== null &&
    getComputedStyle(root).columnGap !== settledGap
  ) {
    measure()
  }
}

// Re-measure when data content/order, maxRows, maxVisibleItems, or collapseFrom changes.
watch(
  [
    () => getDataSignature(props.data, props.getItemKey),
    () => props.maxRows,
    () => props.maxVisibleItems,
    () => props.collapseFrom,
  ],
  () => measure({ reset: true }),
  { flush: 'post' },
)

onUpdated(checkGap)
useWindowEvent('resize', checkGap)

// The data watch only fires on changes, so the first measurement is triggered on mount.
onMounted(() => measure({ reset: true }))

onBeforeUnmount(() => {
  measureToken += 1
  stopObserving()
})

const rootStyles = computed(() =>
  getStyles('root', { className: attrs.class, style: attrs.style as any }),
)

/**
 * Rendered through `<component :is>`: the items come from render props and the overflow
 * indicator has to be cloned so a ref can be attached for measuring it.
 */
const renderChildren = (): VNodeChild => {
  const finalItems = isCollapseStart.value
    ? props.data.slice(-maxVisibleItems.value)
    : props.data.slice(0, maxVisibleItems.value)
  const indexOffset = isCollapseStart.value ? props.data.length - finalItems.length : 0
  const overflowItems = isCollapseStart.value
    ? props.data.slice(0, props.data.length - finalVisibleCount.value)
    : props.data.slice(finalVisibleCount.value)

  const showOverflow = props.data.length > finalVisibleCount.value
  const overflowNode = showOverflow
    ? (slots.overflow?.({ items: overflowItems }) ?? props.renderOverflow?.(overflowItems))
    : null

  // Attach overflowRef so updateOverflowIndicator() can measure the collapsed element.
  const renderedOverflow =
    overflowNode && typeof overflowNode === 'object'
      ? cloneVNode(overflowNode as VNode, { ref: overflowRef }, true)
      : overflowNode

  const items = finalItems.map((item, index) => {
    const visible =
      phase.value === 'measuring' ||
      (isCollapseStart.value
        ? index >= finalItems.length - finalVisibleCount.value
        : index < finalVisibleCount.value)

    if (!visible) {
      return null
    }

    const itemIndex = indexOffset + index
    return slots.item?.({ item, index: itemIndex }) ?? props.renderItem?.(item, itemIndex)
  })

  return isCollapseStart.value ? [renderedOverflow, ...items] : [...items, renderedOverflow]
}

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ root: rootElement, rootElement })
</script>

<template>
  <Box
    :rootRef="setRootRef"
    ref="rootRef"
    :data-single-row="(props.maxRows === 1 && phase === 'normal') || undefined"
    v-bind="{ ...attrs, ...rootStyles }"
  >
    <component :is="renderChildren" />
  </Box>
</template>
