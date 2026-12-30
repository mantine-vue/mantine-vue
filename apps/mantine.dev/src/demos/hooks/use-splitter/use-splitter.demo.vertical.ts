import { defineComponent, h } from 'vue'
import { useSplitter } from '@mantine-vue/hooks'
import type { MantineDemo } from '@/demo'

const colors = ['var(--mantine-color-blue-filled)', 'var(--mantine-color-teal-filled)']
const labels = ['Panel A', 'Panel B']

const code = `
<script setup lang="ts">
import { useSplitter } from '@mantine-vue/hooks'

const colors = ['var(--mantine-color-blue-filled)', 'var(--mantine-color-teal-filled)']
const labels = ['Panel A', 'Panel B']

const splitter = useSplitter({
  panels: [
    { defaultSize: 50, min: 20 },
    { defaultSize: 50, min: 20 },
  ],
  orientation: 'vertical',
})
</script>

<template>
  <div :ref="splitter.ref" style="display: flex; flex-direction: column; height: 300px; border-radius: var(--mantine-radius-md); overflow: hidden;">
    <template v-for="(size, i) in splitter.sizes.value" :key="i">
      <div
        v-if="i > 0"
        v-bind="splitter.getHandleProps({ index: i - 1 })"
        style="height: 4px; flex-shrink: 0; cursor: row-resize; touch-action: none; background-color: var(--mantine-color-default-border); position: relative;"
      >
        <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 40px; height: 8px; border-radius: var(--mantine-radius-xs); background-color: var(--mantine-color-default); border: 1px solid var(--mantine-color-default-border);" />
      </div>
      <div
        :style="{
          height: \`\${size}%\`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors[i],
          color: 'var(--mantine-color-white)',
          fontWeight: 500,
        }"
      >
        {{ labels[i] }} ({{ Math.round(Number(size)) }}%)
      </div>
    </template>
  </div>
</template>
`

const handleStyle = {
  height: '4px',
  flexShrink: 0,
  cursor: 'row-resize',
  touchAction: 'none',
  backgroundColor: 'var(--mantine-color-default-border)',
  position: 'relative' as const,
}

const gripStyle = {
  position: 'absolute' as const,
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: '40px',
  height: '8px',
  borderRadius: 'var(--mantine-radius-xs)',
  backgroundColor: 'var(--mantine-color-default)',
  border: '1px solid var(--mantine-color-default-border)',
}

const Demo = defineComponent({
  name: 'UseSplitterVerticalDemo',
  setup() {
    const splitter = useSplitter({
      panels: [
        { defaultSize: 50, min: 20 },
        { defaultSize: 50, min: 20 },
      ],
      orientation: 'vertical',
    })

    return () =>
      h(
        'div',
        {
          ref: splitter.ref,
          style: {
            display: 'flex',
            flexDirection: 'column',
            height: '300px',
            borderRadius: 'var(--mantine-radius-md)',
            overflow: 'hidden',
          },
        },
        splitter.sizes.value.flatMap((size, i) => [
          i > 0
            ? h(
                'div',
                {
                  key: `handle-${i}`,
                  style: handleStyle,
                  ...splitter.getHandleProps({ index: i - 1 }),
                },
                [h('div', { style: gripStyle })],
              )
            : null,
          h(
            'div',
            {
              key: `panel-${i}`,
              style: {
                height: `${size}%`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors[i],
                color: 'var(--mantine-color-white)',
                fontWeight: 500,
              },
            },
            `${labels[i]} (${Math.round(Number(size))}%)`,
          ),
        ]),
      )
  },
})

export const vertical: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
}
