<script setup lang="ts">
import { Stack, Text } from '@mantine-vue/core'
import { useTilt } from '@mantine-vue/hooks'

const {
  ref: tiltRef,
  roll,
  tilt,
} = useTilt<HTMLDivElement>({
  mouseRollAdjust: (value) => -value * 1.6,
  mouseTiltAdjust: (value) => -value * 1.6,
})
</script>

<template>
  <div ref="tiltRef" :style="{ perspective: '800px', display: 'inline-block' }">
    <Stack
      align="center"
      justify="center"
      :gap="4"
      p="xl"
      :style="{
        transform: `rotateX(${roll * 20}deg) rotateY(${tilt * 20}deg)`,
        transition: 'transform 100ms ease-out',
        width: '320px',
        height: '220px',
        color: 'var(--mantine-color-white)',
        borderRadius: 'var(--mantine-radius-lg)',
        backgroundImage:
          'linear-gradient(135deg, var(--mantine-color-teal-6), var(--mantine-color-cyan-7))',
      }"
    >
      <Text :fw="600" fz="lg">The edge under the cursor lifts towards you</Text>
      <Text size="sm" :opacity="0.8">
        roll: {{ roll.toFixed(2) }} · tilt: {{ tilt.toFixed(2) }}
      </Text>
    </Stack>
  </div>
</template>
