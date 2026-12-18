<script setup lang="ts">
import { Button, Group, Stack, Text } from '@mantine-vue/core'
import { useCountdown } from '@mantine-vue/hooks'

const { count, running, start, stop, reset } = useCountdown({
  countStart: 10_000,
  interval: 1000,
})
</script>

<template>
  <Stack align="center">
    <Text :fz="32" :fw="700" ff="monospace">{{ Math.ceil(count / 1000) }}s</Text>
    <Group>
      <Button :disabled="running" @click="start">Start</Button>
      <Button :disabled="!running" variant="default" @click="stop">Stop</Button>
      <Button variant="default" @click="reset">Reset</Button>
    </Group>
    <Text size="sm" c="dimmed">Running: {{ running ? 'yes' : 'no' }}</Text>
  </Stack>
</template>
