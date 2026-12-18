<script setup lang="ts">
import { ref } from 'vue'
import { CompareSlider, Image, Slider, Stack, Text } from '@mantine-vue/core'

const position = ref(30)
</script>

<template>
  <Stack>
    <CompareSlider
      aria-label="Compare images"
      :w="{ base: 300, sm: 500 }"
      :h="{ base: 192, sm: 320 }"
      :position="position"
      @position-change="position = Math.round($event)"
    >
      <template #before>
        <Image
          src="https://raw.githubusercontent.com/mantinedev/mantine/master/.demo/images/bg-9.png"
          alt="Before"
          h="100%"
          w="100%"
          fit="cover"
        />
      </template>
      <template #after>
        <Image
          src="https://raw.githubusercontent.com/mantinedev/mantine/master/.demo/images/bg-9.png"
          alt="After"
          h="100%"
          w="100%"
          fit="cover"
          :style="{ filter: 'grayscale(1)' }"
        />
      </template>
    </CompareSlider>

    <Text size="sm">Divider position: {{ position }}%</Text>
    <Slider v-model="position" thumb-label="Divider position" :label="(value) => `${value}%`" />
  </Stack>
</template>
