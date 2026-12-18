<script setup lang="ts">
import { useAttrs } from 'vue'
import { Box } from '../core'
import { useInputWrapperContext } from '../components/Input/InputWrapper.context'
import type { InputsGroupFieldsetSlots } from './InputsGroupFieldset.types'

defineOptions({
  name: 'InputsGroupFieldset',
  inheritAttrs: false,
})

const props = defineProps<{
  /** Sets `aria-invalid` on the group element. */
  invalid?: boolean
  /** Sets `aria-required` on the group element. */
  required?: boolean
}>()

defineSlots<InputsGroupFieldsetSlots>()

const attrs = useAttrs()
const ctx = useInputWrapperContext()
</script>

<template>
  <Box
    :aria-labelledby="ctx.labelId"
    :aria-describedby="ctx.describedBy"
    :aria-invalid="props.invalid || undefined"
    :aria-required="props.required || undefined"
    v-bind="attrs"
    component="fieldset"
    :style="[{ border: 0, padding: 0, margin: 0, minWidth: 0 }, attrs.style as any]"
  >
    <slot />
  </Box>
</template>
