<script setup lang="ts">
import { Persona, SimpleGrid } from '@mantine-vue/core'

const statuses = [
  'available',
  'away',
  'busy',
  'do-not-disturb',
  'offline',
  'out-of-office',
  'blocked',
  'unknown',
] as const
</script>

<template>
  <SimpleGrid :cols="{ base: 1, xs: 2 }">
    <Persona
      v-for="status in statuses"
      :key="status"
      name="Jane Doe"
      :secondary-text="status"
      :presence="status"
      :labels="{ [status]: '' }"
    />
  </SimpleGrid>
</template>
