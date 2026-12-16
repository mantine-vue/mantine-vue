<script setup lang="ts">
import { ref, watch } from 'vue'
import { offset, useFloating } from '@floating-ui/vue'
import { Box } from '../../core'
import { useTourContext } from './Tour.context'
import { pressAwareAutoUpdate } from './press-aware-auto-update'
import { useTargetElement } from './use-target-element'
import type { TourTarget } from './Tour.types'

const props = defineProps<{
  target?: TourTarget
  label: string
  /** Focuses the beacon once it is mounted, used to return focus after its tooltip closes */
  withInitialFocus?: boolean
}>()

const emit = defineEmits<{ click: []; initialFocus: [] }>()
const ctx = useTourContext()
const target = useTargetElement(() => props.target)
const floating = ref<HTMLElement | null>(null)
const { floatingStyles } = useFloating(target, floating, {
  placement: 'top-end',
  middleware: [offset({ mainAxis: -4, crossAxis: -4 })],
  whileElementsMounted: pressAwareAutoUpdate,
})

watch(
  [() => props.withInitialFocus, floating],
  ([withInitialFocus, element]) => {
    if (withInitialFocus && element) {
      element.focus({ preventScroll: true })
      emit('initialFocus')
    }
  },
  { immediate: true, flush: 'post' },
)
</script>

<template>
  <Box
    v-if="target"
    component="button"
    type="button"
    :root-ref="(node: any) => (floating = node?.$el ?? node)"
    v-bind="ctx.getStyles('beacon')"
    :style="[ctx.getStyles('beacon').style, floatingStyles]"
    :aria-label="props.label"
    @click="emit('click')"
  >
    <span v-bind="ctx.getStyles('beaconPulse')" />
  </Box>
</template>
