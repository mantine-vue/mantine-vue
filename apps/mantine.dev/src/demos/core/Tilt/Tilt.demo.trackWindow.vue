<script setup lang="ts">
import { Box, Text, Tilt } from '@mantine-vue/core'
</script>

<template>
  <!-- track-window makes the element follow the cursor anywhere on the page,
       not only while it is hovered -->
  <Tilt track-window :max-rotate="12" radius="lg">
    <Box
      :w="220"
      :h="220"
      c="white"
      :style="{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: 'var(--mantine-spacing-md)',
        fontWeight: 600,
        borderRadius: 'var(--mantine-radius-lg)',
        backgroundImage: 'radial-gradient(circle at 30% 30%, #4dabf7, #1971c2)',
      }"
    >
      <Text inherit>Move your cursor anywhere on the page</Text>
    </Box>
  </Tilt>
</template>
