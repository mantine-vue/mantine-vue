<script setup lang="ts">
import { NumberInput } from '@mantine-vue/core'
</script>

<template>
  <NumberInput
    label="Amount"
    description="Arrow = 1, Shift + Arrow or PageUp/PageDown = 10, Alt + Arrow = 0.5"
    :default-value="100"
    :step="1"
    :large-step="10"
    :small-step="0.5"
  />
</template>
