<script setup lang="ts">
import { PhCoins, PhShoppingCart, PhUsers } from '@phosphor-icons/vue'
import { Paper, SimpleGrid, Stat } from '@mantine-vue/core'
</script>

<template>
  <SimpleGrid :cols="{ base: 1, sm: 3 }" w="100%">
    <Paper with-border p="md" radius="md">
      <Stat label="Active users" :value="92410" thousand-separator :diff="12.4">
        <template #icon><PhUsers :size="26" /></template>
      </Stat>
    </Paper>
    <Paper with-border p="md" radius="md">
      <Stat
        label="Revenue"
        :value="1340.5"
        prefix="$"
        :decimal-scale="2"
        fixed-decimal-scale
        thousand-separator
        :diff="-4.1"
      >
        <template #icon><PhCoins :size="26" /></template>
      </Stat>
    </Paper>
    <Paper with-border p="md" radius="md">
      <Stat label="Orders" :value="2847" thousand-separator :diff="0.8">
        <template #icon><PhShoppingCart :size="26" /></template>
      </Stat>
    </Paper>
  </SimpleGrid>
</template>
