<script setup lang="ts">
import { ColorsGenerator } from '@/components/ColorsGenerator'
import PageHead from '@/components/PageHead/PageHead.vue'
</script>

<template>
  <PageHead
    title="Colors generator"
    description="Generate a 10-shade Mantine color palette from any base color, preview it on Mantine Vue components and copy the theme code."
  />
  <ColorsGenerator />
</template>
