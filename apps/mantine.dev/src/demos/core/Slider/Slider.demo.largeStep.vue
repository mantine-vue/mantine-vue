<script setup lang="ts">
import { Slider, Text } from '@mantine-vue/core'
</script>

<template>
  <div>
    <Text size="sm">Focus the thumb, then use Shift + Arrow or PageUp/PageDown to move by 10</Text>
    <Slider :default-value="40" :step="1" :large-step="10" mt="md" />
  </div>
</template>
