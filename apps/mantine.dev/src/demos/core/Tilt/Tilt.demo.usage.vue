<script setup lang="ts">
import { Box, Stack, Text, Tilt, Title } from '@mantine-vue/core'
</script>

<template>
  <Tilt radius="lg">
    <Box
      :w="320"
      :h="220"
      p="xl"
      c="white"
      :style="{
        borderRadius: 'var(--mantine-radius-lg)',
        backgroundImage:
          'linear-gradient(135deg, var(--mantine-color-indigo-6), var(--mantine-color-grape-6))',
      }"
    >
      <Stack justify="center" h="100%" :gap="4">
        <Title :order="3">Hover to tilt</Title>
        <Text>The card reacts to your cursor and returns to its resting position on leave.</Text>
      </Stack>
    </Box>
  </Tilt>
</template>
