<script setup lang="ts">
import { Persona } from '@mantine-vue/core'
</script>

<template>
  <Persona
    name="Jane Doe"
    secondary-text="Product designer"
    :presence="{ status: 'busy', outOfOffice: true }"
  />
</template>
