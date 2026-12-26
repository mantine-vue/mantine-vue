<script lang="ts">
const defaultProps = { hiddenInputValuesSeparator: ',' } as const

export { defaultProps }
</script>

<script setup lang="ts">
import { computed, provide, useAttrs } from 'vue'
import { useUncontrolled } from '@mantine-vue/hooks'
import { resolveNode, useProps, type Primitive, useReactiveSlots } from '../../../core'
import { InputWrapper } from '../../Input'
import { InputsGroupFieldset } from '../../../utils'
import { getGroupInputValue } from '../../../utils/get-group-input-value'
import { SwitchGroupContextKey } from './SwitchGroup.context'
import type { SwitchGroupOwnProps, SwitchGroupSlots } from './SwitchGroup.types'

defineOptions({
  name: 'SwitchGroup',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<SwitchGroupOwnProps>(), {
  label: undefined,
  description: undefined,
  error: undefined,
  readOnly: false,
  disabled: false,
  unstyled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: any[]]
  change: [value: any[]]
}>()

defineSlots<SwitchGroupSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()

const props = useProps('SwitchGroup', defaultProps, rawProps)

const [value, setValue] = useUncontrolled<Primitive[]>({
  value: () => props.modelValue,
  defaultValue: props.defaultValue,
  finalValue: [],
  onChange: (nextValue) => {
    emit('update:modelValue', nextValue)
    emit('change', nextValue)
  },
})

function handleChange(eventOrValue: Event | string, inputValue?: unknown) {
  if (props.readOnly) {
    return
  }

  const itemValue = getGroupInputValue(eventOrValue, inputValue)
  const isCurrentlySelected = value.value.includes(itemValue)

  if (
    !isCurrentlySelected &&
    props.maxSelectedValues &&
    value.value.length >= props.maxSelectedValues
  ) {
    return
  }

  setValue(
    isCurrentlySelected
      ? value.value.filter((item) => item !== itemValue)
      : [...value.value, itemValue],
  )
}

const isStringValue = computed(() => value.value.every((item) => typeof item === 'string'))
const serialized = computed(() => value.value.map(String))

function isDisabled(switchValue: string, selected?: boolean) {
  if (props.disabled) {
    return true
  }

  if (!props.maxSelectedValues) {
    return false
  }

  const isCurrentlySelected = selected ?? serialized.value.includes(switchValue)
  const hasReachedLimit = value.value.length >= props.maxSelectedValues
  return !isCurrentlySelected && hasReachedLimit
}

/** Getters keep the provided object reactive without changing the shape consumers read. */
provide(SwitchGroupContextKey, {
  get value() {
    return serialized.value
  },
  get rawValue() {
    return isStringValue.value ? undefined : value.value
  },
  onChange: handleChange,
  get size() {
    return props.size
  },
  isDisabled,
})

const label = computed(() => resolveNode(props.label, slots.label))
const description = computed(() => resolveNode(props.description, slots.description))
const error = computed(() => resolveNode(props.error, slots.error))

const hiddenInputValue = computed(() => serialized.value.join(props.hiddenInputValuesSeparator))
</script>

<template>
  <InputWrapper
    :size="props.size"
    v-bind="{ ...props.wrapperProps, ...attrs }"
    :label="label"
    :description="description"
    :error="error"
    :class-names="props.classNames"
    :styles="props.styles"
    :vars="props.vars"
    :unstyled="props.unstyled"
    label-element="div"
    __static-selector="SwitchGroup"
  >
    <InputsGroupFieldset role="group">
      <slot />
    </InputsGroupFieldset>

    <input
      type="hidden"
      :name="props.name"
      :value="hiddenInputValue"
      v-bind="props.hiddenInputProps"
    />
  </InputWrapper>
</template>
