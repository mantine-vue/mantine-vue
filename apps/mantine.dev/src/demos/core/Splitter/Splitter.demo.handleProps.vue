<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox, Splitter, SplitterPane, Stack } from '@mantine-vue/core'

const locked = ref(true)

function getHandleProps(index: number) {
  return {
    disabled: index === 0 && locked.value,
    withHandle: index === 0 ? !locked.value : true,
    mod: { locked: index === 0 && locked.value },
    'aria-label': index === 0 ? 'Resize first pane' : 'Resize second pane',
  }
}
</script>

<template>
  <Stack>
    <Checkbox v-model="locked" label="Lock first separator" />
    <Splitter :h="200" :get-handle-props="getHandleProps">
      <SplitterPane :default-size="30" :min="15" bg="blue" c="white" p="md">
        First pane
      </SplitterPane>
      <SplitterPane :default-size="40" :min="15" bg="teal" c="white" p="md">
        Second pane
      </SplitterPane>
      <SplitterPane :default-size="30" :min="15" bg="grape" c="white" p="md">
        Third pane
      </SplitterPane>
    </Splitter>
  </Stack>
</template>
