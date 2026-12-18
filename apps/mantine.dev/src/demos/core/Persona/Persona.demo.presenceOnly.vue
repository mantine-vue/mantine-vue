<script setup lang="ts">
import { Persona, Stack } from '@mantine-vue/core'
</script>

<template>
  <Stack gap="xs">
    <Persona
      name="API"
      secondary-text="All systems operational"
      presence="available"
      presence-only
    />
    <Persona name="Database" secondary-text="Degraded performance" presence="away" presence-only />
    <Persona name="CDN" secondary-text="Major outage" presence="busy" presence-only />
  </Stack>
</template>
