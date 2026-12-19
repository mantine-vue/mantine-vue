<script setup lang="ts">
import { PhCoins, PhDownloadSimple, PhUsers } from '@phosphor-icons/vue'
import { Group, Stat } from '@mantine-vue/core'
</script>

<template>
  <Group :gap="50">
    <Stat label="Users" :value="92410" thousand-separator :diff="12.4">
      <template #icon><PhUsers :size="28" /></template>
    </Stat>
    <Stat
      label="Revenue"
      :value="1340.5"
      prefix="$"
      :decimal-scale="2"
      fixed-decimal-scale
      thousand-separator
      :diff="4.1"
    >
      <template #icon><PhCoins :size="28" /></template>
    </Stat>
    <Stat label="Downloads" :value="18320" thousand-separator>
      <template #icon><PhDownloadSimple :size="28" /></template>
    </Stat>
  </Group>
</template>
