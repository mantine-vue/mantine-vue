<script setup lang="ts">
import { useSplitter, type SplitterPaneSize } from '@mantine-vue/hooks'

const colors = ['var(--mantine-color-blue-filled)', 'var(--mantine-color-teal-filled)']
const labels = ['Fixed 240px sidebar', 'Flexible content']

const {
  ref: containerRef,
  sizes,
  getHandleProps,
} = useSplitter({
  panels: [{ defaultSize: '240px', min: '160px', max: '50%' }, { defaultSize: 100 }],
})

function getPaneStyle(size: SplitterPaneSize) {
  if (typeof size === 'string' && (size.endsWith('px') || size.endsWith('rem'))) {
    return { flexGrow: 0, flexShrink: 1, flexBasis: size }
  }

  return { flexGrow: parseFloat(String(size)), flexShrink: 1, flexBasis: 0 }
}
</script>

<template>
  <div :ref="containerRef" class="container">
    <template v-for="(size, index) in sizes" :key="index">
      <div v-if="index > 0" v-bind="getHandleProps({ index: index - 1 })" class="handle">
        <div class="grip" />
      </div>
      <div class="pane" :style="[getPaneStyle(size), { backgroundColor: colors[index] }]">
        {{ labels[index] }}
      </div>
    </template>
  </div>
</template>

<style scoped>
.container {
  display: flex;
  height: 200px;
  border-radius: var(--mantine-radius-md);
  overflow: hidden;
}

.pane {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--mantine-color-white);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
}

.handle {
  position: relative;
  width: 4px;
  flex-shrink: 0;
  cursor: col-resize;
  touch-action: none;
  background-color: var(--mantine-color-default-border);
}

.grip {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 8px;
  height: 40px;
  border-radius: var(--mantine-radius-xs);
  background-color: var(--mantine-color-default);
  border: 1px solid var(--mantine-color-default-border);
}
</style>
