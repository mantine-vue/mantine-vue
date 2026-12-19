<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { useFocusReturn } from '@mantine-vue/hooks'
import { Box, omitAttrs, rem, useDirection, useProps } from '../../core'
import { FloatingArrow, getArrowMergeDropdownStyles } from '../../utils/Floating'
import { getEscapeLayer } from '../../utils/get-escape-layer'
import { FocusTrap } from '../FocusTrap'
import { OptionalPortal } from '../Portal'
import { Transition as MantineTransitionComponent } from '../Transition'
import { usePopoverContext } from './Popover.context'
import { call } from './popover-utils'
import type { PopoverDropdownSlots } from './Popover.types'

defineOptions({
  name: 'PopoverDropdown',
  inheritAttrs: false,
})

defineSlots<PopoverDropdownSlots>()

const attrs = useAttrs()
const ctx = usePopoverContext()
/** Theme `defaultProps` of the part apply like on any other component. */
const resolved = useProps('PopoverDropdown', null, attrs as Record<string, any>)
const { dir } = useDirection()

const returnFocus = useFocusReturn({
  opened: () => ctx.opened,
  shouldReturnFocus: () => ctx.returnFocus,
})

/** The roles are opt-out because components like `Menu` supply their own. */
const roleAttrs = computed(() =>
  ctx.withRoles
    ? {
        role: 'dialog',
        tabindex: -1,
        id: ctx.getDropdownId(),
        'aria-labelledby': ctx.getTargetId(),
      }
    : {},
)

/**
 * The consumer handler is chained explicitly below, so it must not also reach the
 * element through the fallthrough attributes or it would fire twice.
 */
const dropdownAttrs = computed(() =>
  omitAttrs(resolved, ['onKeydownCapture', 'classNames', 'styles']),
)

const dropdownStyles = computed(() =>
  ctx.getStyles('dropdown', {
    className: attrs.class,
    style: attrs.style,
    classNames: resolved.classNames,
    styles: resolved.styles,
    props: resolved,
  }),
)

/** `merge` draws the arrow as part of the dropdown body, which needs extra styles. */
const mergeStyles = computed(() =>
  ctx.arrowPosition === 'merge' && ctx.withArrow
    ? getArrowMergeDropdownStyles({ position: ctx.placement, dir: dir.value })
    : null,
)

/**
 * A kept-mounted dropdown that is shown again still carries the coordinates of its last
 * position. It stays hidden at the origin until it is positioned, so that focusing it does
 * not scroll the page to the stale position (page jumps on mobile).
 */
const waitingForPosition = computed(
  () => ctx.opened && ctx.keepMounted && !ctx.isPositioned && (ctx.x !== 0 || ctx.y !== 0),
)

const dropdownStyle = computed(() => (transitionStyle: any) => [
  dropdownStyles.value.style,
  transitionStyle,
  mergeStyles.value,
  {
    zIndex: ctx.zIndex,
    ...(waitingForPosition.value
      ? { top: '0px', left: '0px', visibility: 'hidden' as const }
      : { top: `${ctx.y}px`, left: `${ctx.x}px` }),
    // `target` is resolved from the measured target width rather than by CSS, because
    // the dropdown is usually portalled out of the target's containing block.
    width:
      ctx.width === 'target'
        ? ctx.targetWidth === undefined
          ? undefined
          : `${ctx.targetWidth}px`
        : rem(ctx.width as any),
    ...(ctx.referenceHidden ? { display: 'none' } : null),
  },
  attrs.style,
])

/**
 * Capture phase: the dropdown may contain nested widgets that also handle `Escape`, and
 * the popover has to see it first.
 */
function onKeydownCapture(event: KeyboardEvent) {
  call((attrs as any).onKeydownCapture, event)

  if (event.key === 'Escape' && ctx.opened && ctx.closeOnEscape) {
    // A nested layer (another dropdown or a modal) closer to the focused element owns this Escape.
    const layer = getEscapeLayer(event)
    if (layer && layer !== event.currentTarget) {
      return
    }

    ctx.onClose()
    ctx.onDismiss?.()
    returnFocus()
  }
}
</script>

<template>
  <OptionalPortal v-if="!ctx.disabled" v-bind="ctx.portalProps" :within-portal="ctx.withinPortal">
    <!-- Aliased: a bare `<Transition>` in a template resolves to Vue's built-in. -->
    <MantineTransitionComponent
      v-bind="ctx.transitionProps"
      :mounted="ctx.opened"
      :keep-mounted="ctx.keepMounted"
    >
      <template #default="transitionStyle">
        <FocusTrap
          :active="ctx.trapFocus && ctx.opened && !waitingForPosition"
          :inner-ref="ctx.floating"
        >
          <Box
            v-bind="{ ...roleAttrs, ...dropdownAttrs, ...dropdownStyles }"
            :data-mantine-escape-popover="(ctx.opened && ctx.closeOnEscape) || undefined"
            :data-position="ctx.placement"
            :data-fixed="ctx.floatingStrategy === 'fixed' || undefined"
            :style="dropdownStyle(transitionStyle)"
            @keydown.capture="onKeydownCapture"
          >
            <slot />
            <FloatingArrow
              :ref="ctx.arrowRef"
              v-bind="
                ctx.getStyles('arrow', {
                  classNames: resolved.classNames,
                  styles: resolved.styles,
                  props: resolved,
                })
              "
              :visible="ctx.withArrow"
              :position="ctx.placement"
              :arrow-size="ctx.arrowSize"
              :arrow-offset="ctx.arrowOffset"
              :arrow-radius="ctx.arrowRadius"
              :arrow-position="ctx.arrowPosition"
              :arrow-x="ctx.arrowX"
              :arrow-y="ctx.arrowY"
            />
          </Box>
        </FocusTrap>
      </template>
    </MantineTransitionComponent>
  </OptionalPortal>
</template>
