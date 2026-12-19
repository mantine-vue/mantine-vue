<script setup lang="ts">
import { Stack, Text, Title } from '@mantine-vue/core'
import { useTilt } from '@mantine-vue/hooks'

const { ref: tiltRef, roll, tilt, source } = useTilt<HTMLDivElement>()
</script>

<template>
  <div ref="tiltRef" :style="{ perspective: '800px', display: 'inline-block' }">
    <Stack
      align="center"
      justify="center"
      :gap="4"
      p="xl"
      :style="{
        width: '320px',
        height: '220px',
        borderRadius: 'var(--mantine-radius-lg)',
        color: 'var(--mantine-color-white)',
        backgroundImage:
          'linear-gradient(135deg, var(--mantine-color-indigo-6), var(--mantine-color-grape-6))',
        transform: `rotateX(${roll * 20}deg) rotateY(${tilt * 20}deg)`,
        transition: 'transform 100ms ease-out',
      }"
    >
      <Title :order="3">Move your cursor</Title>
      <Text>The edge under the pointer moves away from you</Text>
      <Text size="sm" :opacity="0.8">
        source: {{ source }} · roll: {{ roll.toFixed(2) }} · tilt: {{ tilt.toFixed(2) }}
      </Text>
    </Stack>
  </div>
</template>
