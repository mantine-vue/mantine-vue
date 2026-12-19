<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@mantine-vue/core'
import { useCountdown } from '@mantine-vue/hooks'

const { count, running, start } = useCountdown({
  countStart: 30_000,
  interval: 1000,
})

const seconds = computed(() => Math.ceil(count.value / 1000))
</script>

<template>
  <Button :disabled="running" :w="220" @click="start">
    {{ running ? `Resend code in ${seconds}s` : 'Resend code' }}
  </Button>
</template>
