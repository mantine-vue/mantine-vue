<script lang="ts">
import { createVarsResolver, getThemeColor, rem } from '../../core'

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((theme, { size, color }) => ({
  root: {
    '--qr-size': rem(size),
    '--qr-color': color ? getThemeColor(color, theme) : undefined,
  },
}))

const defaultProps = {
  errorCorrectionLevel: 'M',
  margin: 4,
} as const

export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { computed, ref, useAttrs, useSlots } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps, useStyles } from '../../core'
import { encodeQR } from './encode-qr'
import { getQRCodePath } from './get-qr-code-path'
import type { QRCodeOwnProps, QRCodeSlots } from './QRCode.types'
import classes from './QRCode.module.css'

defineOptions({
  name: 'QRCode',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<QRCodeOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  size: undefined,
  errorCorrectionLevel: undefined,
  color: undefined,
  margin: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})

defineSlots<QRCodeSlots>()

const attrs = useAttrs()
const slots = useSlots()

const props = useProps('QRCode', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'QRCode',
  classes,
  props,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  varsResolver,
  unstyled: props.unstyled,
})

/** `aria-label` and `aria-labelledby` name the svg, not the root element */
const rootAttrs = computed(() => {
  const { 'aria-label': _label, 'aria-labelledby': _labelledBy, ...others } = attrs
  return others
})

const ariaLabel = computed(() => attrs['aria-label'] as string | undefined)
const ariaLabelledBy = computed(() => attrs['aria-labelledby'] as string | undefined)
const quietZone = computed(() =>
  Number.isFinite(props.margin) ? Math.max(0, Math.floor(props.margin!)) : defaultProps.margin,
)

const encoded = computed(() => {
  try {
    return encodeQR(props.value, { errorCorrectionLevel: props.errorCorrectionLevel })
  } catch (error) {
    if (error instanceof RangeError) {
      return null
    }

    throw error
  }
})

const total = computed(() => (encoded.value?.size ?? 0) + quietZone.value * 2)
const path = computed(() =>
  encoded.value ? getQRCodePath(encoded.value.matrix, quietZone.value) : null,
)

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <Box :rootRef="setRootRef" v-bind="{ ...rootAttrs, ...getStyles('root') }">
    <svg
      :viewBox="`0 0 ${total} ${total}`"
      role="img"
      :aria-label="ariaLabel ?? props.value"
      :aria-labelledby="ariaLabelledBy"
      shape-rendering="crispEdges"
      v-bind="getStyles('svg')"
    >
      <path v-if="path" :d="path" fill="var(--qr-color)" />
    </svg>
    <div v-if="slots.logo" v-bind="getStyles('logo')"><slot name="logo" /></div>
  </Box>
</template>
