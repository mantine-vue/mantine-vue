<script setup lang="ts">
import { Box, Text } from '@mantine-vue/core'
import { clamp, useTilt } from '@mantine-vue/hooks'

// With trackWindow: true the effect follows the cursor everywhere on the page,
// not only while the element is hovered
const { ref: tiltRef, roll, tilt } = useTilt<HTMLDivElement>({ trackWindow: true })
</script>

<template>
  <Box
    :style="{
      perspective: '1000px',
      minHeight: '260px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }"
  >
    <div ref="tiltRef" :style="{ display: 'inline-block' }">
      <Box
        :style="{
          transform: `rotateX(${clamp(roll, -0.5, 0.5) * 30}deg) rotateY(${clamp(tilt, -0.5, 0.5) * 30}deg)`,
          transition: 'transform 120ms ease-out',
          width: '200px',
          height: '200px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: 'var(--mantine-spacing-md)',
          fontWeight: 600,
          color: 'var(--mantine-color-white)',
          borderRadius: 'var(--mantine-radius-lg)',
          backgroundImage: 'radial-gradient(circle at 30% 30%, #4dabf7, #1971c2)',
          boxShadow: 'var(--mantine-shadow-lg)',
        }"
      >
        <Text inherit>Move your cursor anywhere on the page</Text>
      </Box>
    </div>
  </Box>
</template>
