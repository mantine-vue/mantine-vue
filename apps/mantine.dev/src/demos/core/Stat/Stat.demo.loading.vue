<script setup lang="ts">
import { Group, Stat } from '@mantine-vue/core'
</script>

<template>
  <Group :gap="50">
    <Stat label="Active users" :value="92410" thousand-separator loading />
    <Stat
      label="Revenue"
      :value="1340.5"
      prefix="$"
      :decimal-scale="2"
      fixed-decimal-scale
      thousand-separator
      loading
    />
  </Group>
</template>
