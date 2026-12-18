<script setup lang="ts">
import { CompareSlider, Image } from '@mantine-vue/core'
</script>

<template>
  <CompareSlider
    aria-label="Compare images"
    disabled
    :default-position="40"
    :w="{ base: 300, sm: 500 }"
    :h="{ base: 192, sm: 320 }"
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
</template>
