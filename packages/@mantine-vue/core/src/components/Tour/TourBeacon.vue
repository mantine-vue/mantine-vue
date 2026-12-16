<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { computed, ref, useAttrs } from 'vue'
import { offset, useFloating } from '@floating-ui/vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, omitAttrs, useDirection, useProps } from '../../core'
import { getFloatingPosition } from '../../utils/Floating'
import { useTourContext } from './Tour.context'
import { pressAwareAutoUpdate } from './press-aware-auto-update'
import { useTargetElement } from './use-target-element'
import type { TourBeaconProps } from './Tour.types'
defineOptions({ name: 'TourBeacon', inheritAttrs: false })
const rawProps = withDefaults(defineProps<TourBeaconProps & RootRefProps<HTMLButtonElement>>(), {
  classNames: undefined,
  styles: undefined,
})
const props = useProps('TourBeacon', null, rawProps)
const attrs = useAttrs()
const ctx = useTourContext()
const { dir } = useDirection()
const element = useTargetElement(() => props.target)
const floating = ref<HTMLElement | null>(null)
const { floatingStyles } = useFloating(element, floating, {
  placement: computed(() => getFloatingPosition(dir.value, 'right-start')),
  middleware: [offset(8)],
  whileElementsMounted: pressAwareAutoUpdate,
})
const beaconStyles = computed(() =>
  ctx.getStyles('beacon', {
    className: attrs.class,
    style: attrs.style,
    classNames: props.classNames,
    styles: props.styles,
  }),
)
function setBeaconRef(node: any) {
  const value = node?.$el ?? node ?? null
  floating.value = value
  assignRef(props.rootRef, value)
}
</script>
<template>
  <Box
    v-if="element"
    component="button"
    type="button"
    :root-ref="setBeaconRef"
    v-bind="{ ...beaconStyles, ...omitAttrs(attrs, ['class', 'style']) }"
    :style="[beaconStyles.style, floatingStyles]"
    :aria-label="attrs['aria-label'] || ctx.labels.beacon"
    ><span v-bind="ctx.getStyles('beaconPulse')"
  /></Box>
</template>
