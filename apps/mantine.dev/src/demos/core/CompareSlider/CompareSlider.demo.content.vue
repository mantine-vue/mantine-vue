<script setup lang="ts">
import { Box, Center, CompareSlider, Stack, Text, Title } from '@mantine-vue/core'

const panels = {
  before: { background: 'gray.1', color: 'dark.6', label: 'Before', title: 'Old design' },
  after: { background: 'dark.7', color: 'white', label: 'After', title: 'New design' },
}
</script>

<template>
  <CompareSlider
    aria-label="Compare designs"
    :h="{ base: 156, sm: 260 }"
    :w="{ base: 300, sm: 500 }"
  >
    <template v-for="(panel, side) in panels" :key="side" #[side]>
      <Box h="100%" w="100%" :bg="panel.background" :c="panel.color">
        <Center h="100%">
          <Stack :gap="4" align="center">
            <Text tt="uppercase" :fw="700" fz="xs" :opacity="0.7">{{ panel.label }}</Text>
            <Title :order="3">{{ panel.title }}</Title>
          </Stack>
        </Center>
      </Box>
    </template>
  </CompareSlider>
</template>
