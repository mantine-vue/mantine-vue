<script setup lang="ts">
import { ref } from 'vue'
import { ColorWheel, Text } from '@mantine-vue/core'

const value = ref(0)
const endValue = ref(0)
</script>

<template>
  <div>
    <ColorWheel v-model="value" aria-label="Color wheel" @change-end="endValue = $event" />
    <Text mt="md">Current value: {{ value }}</Text>
    <Text>End value: {{ endValue }}</Text>
  </div>
</template>
