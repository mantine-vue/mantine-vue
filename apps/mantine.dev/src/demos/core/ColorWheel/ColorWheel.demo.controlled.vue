<script setup lang="ts">
import { ref } from 'vue'
import { ColorSwatch, ColorWheel, Group, Stack, Text } from '@mantine-vue/core'

const hue = ref(210)
</script>

<template>
  <Stack align="center">
    <Group>
      <ColorSwatch :color="`hsl(${hue}, 100%, 50%)`" />
      <Text size="sm">Hue: {{ hue }}°</Text>
    </Group>
    <ColorWheel v-model="hue" aria-label="Color wheel" />
  </Stack>
</template>
