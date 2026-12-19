<script setup lang="ts">
import { QRCode, Stack, Text } from '@mantine-vue/core'

const levels = [
  { level: 'L', label: 'Low (~7%)' },
  { level: 'M', label: 'Medium (~15%)' },
  { level: 'Q', label: 'Quartile (~25%)' },
  { level: 'H', label: 'High (~30%)' },
] as const
</script>

<template>
  <Stack>
    <Stack v-for="{ level, label } in levels" :key="level" align="center" gap="xs">
      <QRCode value="https://mantine.dev" :error-correction-level="level" :size="120" />
      <Text size="sm">{{ label }}</Text>
    </Stack>
  </Stack>
</template>
