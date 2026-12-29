<script setup lang="ts">
import { computed, useAttrs, type VNodeChild } from 'vue'
import {
  hasNode,
  omitAttrs,
  resolveNode,
  useProps,
  useReactiveSlots,
  toMountableNode,
} from '../../core'
import { UnstyledButton } from '../UnstyledButton'
import { useMenuContext } from './Menu.context'
import { call, isDataDisabled } from './menu-utils'
import type { MenuItemProps, MenuItemSlots } from './Menu.types'

defineOptions({
  name: 'MenuItem',
  inheritAttrs: false,
})

// Intentionally undefined to preserve downstream defaults.
const props = withDefaults(defineProps<MenuItemProps>(), {
  component: 'button',
  closeMenuOnClick: undefined,
  leftSection: undefined,
  rightSection: undefined,
  indicator: undefined,
  disabled: false,
  reserveIndicator: false,
})

defineSlots<MenuItemSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()
const ctx = useMenuContext()

/**
 * The consumer handlers are chained explicitly below, so they must not also reach the
 * element through the fallthrough attributes or they would fire twice.
 */
const resolved = useProps('MenuItem', null, attrs as Record<string, any>)

const itemAttrs = computed(() =>
  omitAttrs(resolved, ['onClick', 'onMousedown', 'classNames', 'styles']),
)

/** Every part receives the item's own and its theme `classNames` and `styles`. */
const partStyles = (selector: string, options: Record<string, any> = {}) =>
  ctx.getStyles(selector, {
    classNames: resolved.classNames,
    styles: resolved.styles,
    props: resolved,
    ...options,
  })

const itemStyles = computed(() =>
  partStyles('item', { className: attrs.class, style: attrs.style }),
)

/** `all` reserves the indicator space on every item so all labels line up. */
const withIndicator = computed(() => ctx.alignItemsLabels === 'all' || props.reserveIndicator)

const leftSection = computed(() => resolveNode(props.leftSection, slots.leftSection))
const rightSection = computed(() => resolveNode(props.rightSection, slots.rightSection))

/** `data-disabled` marks an item disabled without setting the attribute on a link. */
const isDisabled = computed(() => props.disabled || isDataDisabled(attrs) || undefined)

const ariaDisabled = computed(() => (attrs as any)['aria-disabled'] ?? isDisabled.value)

/** Prevents the dropdown from losing focus before the click is handled. */
function onMousedown(event: MouseEvent) {
  event.preventDefault()
  ;(attrs as any).onMousedown?.(event)
}

function onClick(event: MouseEvent) {
  call((attrs as any).onClick, event)

  if (!isDisabled.value && (props.closeMenuOnClick ?? ctx.closeOnItemClick)) {
    ctx.closeDropdownImmediately()
  }
}

/** `data-disabled` items stay focusable, but they cannot be activated with the keyboard. */
function onKeydown(event: KeyboardEvent) {
  if (isDataDisabled(attrs) && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault()
  }
}

/** Renderable content cannot be interpolated as text. */
const renderIndicator = (): VNodeChild => toMountableNode(props.indicator)
const renderLeftSection = (): VNodeChild => toMountableNode(leftSection.value)
const renderRightSection = (): VNodeChild => toMountableNode(rightSection.value)
</script>

<template>
  <UnstyledButton
    v-bind="{ ...itemAttrs, ...itemStyles }"
    :component="props.component"
    :type="props.component === 'button' ? 'button' : undefined"
    :role="(attrs as any).role ?? 'menuitem'"
    :tabindex="ctx.menuItemTabIndex"
    :disabled="props.disabled || undefined"
    :aria-disabled="ariaDisabled"
    data-menu-item=""
    :data-disabled="isDisabled"
    data-mantine-stop-propagation="true"
    :unstyled="ctx.unstyled"
    @mousedown="onMousedown"
    @click="onClick"
    @keydown="onKeydown"
  >
    <span v-if="withIndicator" v-bind="partStyles('itemIndicator')">
      <component :is="renderIndicator" />
    </span>

    <span v-if="hasNode(leftSection)" v-bind="partStyles('itemSection')" data-position="left">
      <component :is="renderLeftSection" />
    </span>

    <span v-bind="partStyles('itemLabel')" data-menu-item-label=""><slot /></span>

    <span v-if="hasNode(rightSection)" v-bind="partStyles('itemSection')" data-position="right">
      <component :is="renderRightSection" />
    </span>
  </UnstyledButton>
</template>
