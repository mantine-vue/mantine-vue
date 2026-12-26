<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { ref, computed, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { resolveNode, useMantineEnv, useProps, useReactiveSlots } from '../../core'
import { InputBase } from '../InputBase'
import { TextareaAutosize } from './Autosize'
import type { TextareaOwnProps, TextareaSlots } from './Textarea.types'

defineOptions({
  name: 'Textarea',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<TextareaOwnProps & RootRefProps<Element>>(), {
  modelValue: undefined,
  defaultValue: undefined,
  autosize: false,
  maxRows: undefined,
  minRows: undefined,
  resize: undefined,
  // Intentionally undefined to preserve downstream defaults.
  bottomSection: undefined,
  bottomSectionProps: undefined,
  __staticSelector: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  change: [value: string]
}>()

defineSlots<TextareaSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()
const env = useMantineEnv()

const props = useProps(['Input', 'InputWrapper', 'Textarea'], null, rawProps)

const shouldAutosize = computed(() => props.autosize && env !== 'test')

const autosizeProps = computed(() =>
  shouldAutosize.value
    ? { maxRows: props.maxRows, minRows: props.minRows }
    : // A plain textarea has no `minRows`, but the row count still carries over.
      { rows: props.minRows },
)

const bottomSection = computed(() => resolveNode(props.bottomSection, slots.bottomSection))

const dataNoOverflow = computed(() =>
  props.autosize && props.maxRows === undefined ? true : undefined,
)

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <InputBase
    :root-ref="setRootRef"
    v-bind="{ ...attrs, ...autosizeProps, 'data-no-overflow': dataNoOverflow }"
    :model-value="props.modelValue"
    :default-value="props.defaultValue"
    :component="shouldAutosize ? TextareaAutosize : 'textarea'"
    :__static-selector="props.__staticSelector || 'Textarea'"
    multiline
    :__bottom-section="bottomSection"
    :__bottom-section-props="props.bottomSectionProps"
    :style="[{ '--input-resize': props.resize }, (attrs as any).style]"
    @update:model-value="emit('update:modelValue', $event)"
    @change="emit('change', $event)"
  >
    <template v-if="slots.default" #default><slot /></template>
    <template v-if="slots.label" #label><slot name="label" /></template>
    <template v-if="slots.description" #description><slot name="description" /></template>
    <template v-if="slots.error" #error><slot name="error" /></template>
    <template v-if="slots.leftSection" #leftSection><slot name="leftSection" /></template>
    <template v-if="slots.rightSection" #rightSection><slot name="rightSection" /></template>
  </InputBase>
</template>
