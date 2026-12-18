<script setup lang="ts">
import { Stat } from '@mantine-vue/core'
</script>

<template>
  <Stat>
    <Stat.Value prefix="$">1,340.50</Stat.Value>
    <Stat.Label>Total revenue</Stat.Label>
    <Stat.Diff :value="12.4" />
  </Stat>
</template>
