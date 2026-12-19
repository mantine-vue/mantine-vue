<script setup lang="ts">
import { Button, Stack, Text } from '@mantine-vue/core'
import { useCountdown } from '@mantine-vue/hooks'

const { formatted, reset, start } = useCountdown({
  countStart: 5000,
  interval: 30,
  autoStart: true,
})

function restart() {
  reset()
  start()
}
</script>

<template>
  <Stack align="center">
    <Text :fz="32" :fw="700" :style="{ fontVariantNumeric: 'tabular-nums' }">
      {{ formatted.seconds }}.{{ formatted.milliseconds.toString().padStart(3, '0') }}
    </Text>
    <Button @click="restart">Restart</Button>
  </Stack>
</template>
