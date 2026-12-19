<script setup lang="ts">
import { Group, Stat } from '@mantine-vue/core'
</script>

<template>
  <Group :gap="50">
    <Stat label="Revenue" :value="92410" thousand-separator :diff="12.4" />
    <Stat label="Churn rate" :value="2.1" suffix="%" :diff="-8.2" positive-direction="down" />
    <Stat label="Stable" :value="512" :diff="0" :with-diff-icon="false" />
  </Group>
</template>
