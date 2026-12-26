<script setup lang="ts">
import { ref, watch } from 'vue'
import { ColorPicker, Popover, UnstyledButton } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'

defineOptions({ name: 'PdfColorPopover', inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** `null` for no color. */
    modelValue: string | null
    label: string

    /** Whether there may be no color. */
    clearable?: boolean
  }>(),
  { clearable: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()

const { config, labels, getStyles } = usePdfContext()
const opened = ref(false)
const value = ref(props.modelValue ?? '#ffffff')

watch(
  () => props.modelValue,
  (next) => {
    value.value = next ?? value.value
  },
)

function select(next: string | null) {
  emit('update:modelValue', next)
}
</script>

<template>
  <Popover v-model:opened="opened" position="bottom" shadow="md" trap-focus with-arrow>
    <Popover.Target>
      <UnstyledButton
        v-bind="getStyles('swatch')"
        :aria-label="`${props.label}: ${props.modelValue ?? labels.none}`"
        :title="props.label"
        :data-empty="props.modelValue === null || undefined"
        :style="{ '--pdf-swatch': props.modelValue ?? undefined }"
        @click="opened = !opened"
      />
    </Popover.Target>
    <Popover.Dropdown v-bind="getStyles('portal')" p="sm">
      <div v-bind="getStyles('colorTitle')">{{ props.label }}</div>
      <ColorPicker
        :model-value="value"
        format="hex"
        size="sm"
        :swatches="config.colors"
        :swatches-per-row="8"
        :saturation-label="props.label"
        :hue-label="props.label"
        @update:model-value="select"
      />
      <UnstyledButton
        v-if="props.clearable"
        v-bind="getStyles('colorNone')"
        @click="(select(null), (opened = false))"
      >
        <PdfActionIcon icon="x" :size="14" /> {{ labels.none }}
      </UnstyledButton>
    </Popover.Dropdown>
  </Popover>
</template>
