<script setup lang="ts">
import { ref } from 'vue'
import { Button, Stack, Stat } from '@mantine-vue/core'

const value = ref(92410)
</script>

<template>
  <Stack align="flex-start">
    <Stat label="Active users" :value="value" thousand-separator animate />
    <Button @click="value = Math.round(Math.random() * 100000)">Update value</Button>
  </Stack>
</template>
