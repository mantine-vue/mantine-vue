<script setup lang="ts">
import { computed } from 'vue'
import { Group, Paper, Stack, Text } from '@mantine-vue/core'
import { useCountdown } from '@mantine-vue/hooks'

const targetDate = new Date(Date.now() + 2 * 24 * 3600 * 1000 + 8_130_000)
const { formatted } = useCountdown({ targetDate })

const segments = computed(() => [
  { value: formatted.value.days, label: 'Days' },
  { value: formatted.value.hours, label: 'Hours' },
  { value: formatted.value.minutes, label: 'Minutes' },
  { value: formatted.value.seconds, label: 'Seconds' },
])
</script>

<template>
  <Group justify="center">
    <Paper v-for="segment in segments" :key="segment.label" with-border p="md" radius="md" :w="70">
      <Stack align="center" :gap="2">
        <Text :fw="700" :fz="28" ff="monospace">
          {{ segment.value.toString().padStart(2, '0') }}
        </Text>
        <Text c="dimmed" size="xs" tt="uppercase">{{ segment.label }}</Text>
      </Stack>
    </Paper>
  </Group>
</template>
