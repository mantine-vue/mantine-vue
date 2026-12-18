<script lang="ts">
const defaultProps = {
  depth: 1,
  shift: 20,
} as const
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { computed, ref, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps } from '../../../core'
import { useTiltContext } from '../Tilt.context'
import type { TiltLayerOwnProps, TiltLayerSlots } from './TiltLayer.types'

defineOptions({
  name: 'TiltLayer',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<TiltLayerOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  depth: undefined,
  shift: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})

defineSlots<TiltLayerSlots>()

const attrs = useAttrs()
const props = useProps('TiltLayer', defaultProps, rawProps)
const ctx = useTiltContext()

const offset = computed(() => props.depth! * props.shift!)

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <Box
    :rootRef="setRootRef"
    v-bind="{
      ...attrs,
      ...ctx.getStyles('layer', {
        className: attrs.class,
        classNames: props.classNames,
        styles: props.styles,
        style: [
          {
            transform: `translate(${ctx.tilt * offset}px, ${-ctx.roll * offset}px)`,
            transition: ctx.transition,
          },
          attrs.style,
        ],
      }),
    }"
    ><slot
  /></Box>
</template>
