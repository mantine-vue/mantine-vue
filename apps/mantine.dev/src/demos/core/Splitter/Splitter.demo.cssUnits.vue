<script setup lang="ts">
import { Splitter, SplitterPane } from '@mantine-vue/core'

const paneStyle = { display: 'flex', alignItems: 'center', justifyContent: 'center' }
</script>

<template>
  <Splitter :h="200">
    <SplitterPane
      default-size="240px"
      min="160px"
      max="50%"
      bg="blue"
      c="white"
      :fw="500"
      :style="paneStyle"
    >
      Fixed 240px sidebar
    </SplitterPane>
    <SplitterPane :default-size="100" bg="teal" c="white" :fw="500" :style="paneStyle">
      Flexible content
    </SplitterPane>
  </Splitter>
</template>
