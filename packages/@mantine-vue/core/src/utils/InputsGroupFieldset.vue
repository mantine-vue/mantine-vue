<script setup lang="ts">
import { useAttrs } from 'vue'
import { Box } from '../core'
import { useInputWrapperContext } from '../components/Input/InputWrapper.context'
import type { InputsGroupFieldsetSlots } from './InputsGroupFieldset.types'

defineOptions({
  name: 'InputsGroupFieldset',
  inheritAttrs: false,
})

defineSlots<InputsGroupFieldsetSlots>()

const attrs = useAttrs()
const ctx = useInputWrapperContext()
</script>

<template>
  <Box
    :aria-labelledby="ctx.labelId"
    :aria-describedby="ctx.describedBy"
    v-bind="attrs"
    component="fieldset"
    :style="[{ border: 0, padding: 0, margin: 0, minWidth: 0 }, attrs.style as any]"
  >
    <slot />
  </Box>
</template>
