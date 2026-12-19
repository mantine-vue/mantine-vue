<script setup lang="ts">
import { ColorWheel, Group, Stack, Text } from '@mantine-vue/core'
</script>

<template>
  <Group justify="center">
    <Stack align="center" gap="xs">
      <ColorWheel aria-label="Vivid" :saturation="100" :lightness="50" :default-value="210" />
      <Text size="sm">saturation=100 lightness=50</Text>
    </Stack>

    <Stack align="center" gap="xs">
      <ColorWheel aria-label="Pastel" :saturation="60" :lightness="70" :default-value="210" />
      <Text size="sm">saturation=60 lightness=70</Text>
    </Stack>
  </Group>
</template>
