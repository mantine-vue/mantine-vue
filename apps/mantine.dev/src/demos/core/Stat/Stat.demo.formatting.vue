<script setup lang="ts">
import { Group, Stat } from '@mantine-vue/core'
</script>

<template>
  <Group :gap="50">
    <Stat
      label="Revenue"
      :value="1340.5"
      prefix="$"
      :decimal-scale="2"
      fixed-decimal-scale
      thousand-separator
    />
    <Stat label="Conversion" :value="4.28" suffix="%" />
    <Stat label="Storage used" :value="82" suffix="/ 100 GB" />
  </Group>
</template>
