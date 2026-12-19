<script setup lang="ts">
import { Badge, Group, ScrollArea } from '@mantine-vue/core'
</script>

<template>
  <ScrollArea :w="420" scrollbars="x" scroll-fade="x" :scroll-fade-size="40" py="sm">
    <Group wrap="nowrap" gap="xs">
      <Badge v-for="index in 25" :key="index" variant="light" size="lg" :style="{ flexShrink: 0 }">
        Item {{ index }}
      </Badge>
    </Group>
  </ScrollArea>
</template>
