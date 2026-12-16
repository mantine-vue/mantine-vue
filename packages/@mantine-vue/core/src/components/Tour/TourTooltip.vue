<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { computed, onBeforeUnmount, ref, useAttrs, watch } from 'vue'
import { flip, offset, shift, useFloating } from '@floating-ui/vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, omitAttrs, useDirection, useProps } from '../../core'
import { getFloatingPosition } from '../../utils/Floating'
import { FocusTrap } from '../FocusTrap'
import { Transition as MantineTransition } from '../Transition'
import { useTourContext } from './Tour.context'
import { pressAwareAutoUpdate } from './press-aware-auto-update'
import { useTooltipAutoFocus } from './use-tooltip-auto-focus'
import type { TourTooltipProps } from './Tour.types'
defineOptions({ name: 'TourTooltip', inheritAttrs: false })
const rawProps = withDefaults(defineProps<TourTooltipProps & RootRefProps<HTMLElement>>(), {
  position: undefined,
  mounted: false,
  classNames: undefined,
  styles: undefined,
})
const props = useProps('TourTooltip', { position: 'bottom' } as const, rawProps)
const attrs = useAttrs()
const ctx = useTourContext()
const { dir } = useDirection()
const floating = ref<HTMLElement | null>(null)
const target = computed(() => props.targetElement ?? null)
const { floatingStyles } = useFloating(target, floating, {
  placement: computed(() => getFloatingPosition(dir.value, props.position ?? 'bottom')),
  middleware: [offset(12), flip(), shift({ padding: 8, crossAxis: true })],
  whileElementsMounted: pressAwareAutoUpdate,
})
const trapActive = computed(() => props.mounted && ctx.withOverlay && !ctx.withOverlayInteraction)
const transition = computed(() => ({ ...ctx.transitionProps, ...props.transitionProps }))
const tooltipStyles = computed(() =>
  ctx.getStyles('tooltip', {
    className: attrs.class,
    style: attrs.style,
    classNames: props.classNames,
    styles: props.styles,
  }),
)
const autoFocusRef = useTooltipAutoFocus({
  autoFocus: () => props.mounted && !trapActive.value,
  opened: () => props.mounted,
  step: () => ctx.step,
})
function setTooltipRef(node: any) {
  const element: HTMLElement | null = node?.$el ?? node ?? null
  floating.value = element
  autoFocusRef(element)
  assignRef(props.rootRef, element)
}
watch(target, (value) => ctx.setTargetElement(value), { immediate: true })
onBeforeUnmount(() => ctx.setTargetElement(null))
</script>
<template>
  <MantineTransition
    :mounted="props.mounted"
    :duration="transition.duration ?? 200"
    :transition="transition.transition ?? 'fade'"
    :timing-function="transition.timingFunction"
    ><template #default="transitionStyle"
      ><FocusTrap :active="trapActive"
        ><Box
          :root-ref="setTooltipRef"
          :role="attrs.role ?? 'dialog'"
          :tabindex="attrs.tabindex ?? -1"
          :aria-labelledby="
            attrs['aria-labelledby'] ?? (ctx.titleMounted ? ctx.titleId : undefined)
          "
          :aria-label="
            attrs['aria-label'] ??
            (ctx.titleMounted ? undefined : ctx.labels.stepCounter(ctx.step + 1, ctx.stepsCount))
          "
          :aria-describedby="
            attrs['aria-describedby'] ?? (ctx.bodyMounted ? ctx.bodyId : undefined)
          "
          v-bind="{ ...tooltipStyles, ...omitAttrs(attrs, ['class', 'style']) }"
          :data-centered="!target || undefined"
          :style="[tooltipStyles.style, target ? floatingStyles : {}, transitionStyle]"
          ><FocusTrap.InitialFocus v-if="trapActive" /><slot /></Box></FocusTrap></template
  ></MantineTransition>
</template>
