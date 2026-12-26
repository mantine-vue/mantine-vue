<script setup lang="ts">
import { computed, provide, useAttrs } from 'vue'
import { useId, useUncontrolled } from '@mantine-vue/hooks'
import { resolveNode, useProps, type Primitive, useReactiveSlots } from '../../../core'
import { InputWrapper } from '../../Input'
import { InputsGroupFieldset } from '../../../utils'
import { getGroupInputValue } from '../../../utils/get-group-input-value'
import { RadioGroupContextKey } from './RadioGroup.context'
import type { RadioGroupOwnProps, RadioGroupSlots } from './RadioGroup.types'

defineOptions({
  name: 'RadioGroup',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<RadioGroupOwnProps>(), {
  label: undefined,
  description: undefined,
  error: undefined,
  modelValue: undefined,
  defaultValue: undefined,
  readOnly: false,
  disabled: false,
  unstyled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: any]
  change: [value: any]
}>()

defineSlots<RadioGroupSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()

const props = useProps('RadioGroup', null, rawProps)

const name = useId(props.name)

const [value, setValue] = useUncontrolled<Primitive>({
  value: () => props.modelValue,
  defaultValue: props.defaultValue,
  finalValue: '',
  onChange: (nextValue) => {
    emit('update:modelValue', nextValue)
    emit('change', nextValue)
  },
})

function handleChange(eventOrValue: Event | string, inputValue?: unknown) {
  if (!props.readOnly) {
    setValue(getGroupInputValue(eventOrValue, inputValue))
  }
}

/** Getters keep the provided object reactive without changing the shape consumers read. */
provide(RadioGroupContextKey, {
  get value() {
    return value.value === null ? null : String(value.value)
  },
  get rawValue() {
    return typeof value.value === 'string' || value.value === null ? undefined : value.value
  },
  onChange: handleChange,
  get size() {
    return props.size
  },
  get name() {
    return name.value || props.name
  },
  get disabled() {
    return props.disabled
  },
})

const label = computed(() => resolveNode(props.label, slots.label))
const description = computed(() => resolveNode(props.description, slots.description))
const error = computed(() => resolveNode(props.error, slots.error))

/** `required` falls through to `InputWrapper`; a bare `required` attribute arrives as `''`. */
const isRequired = computed(() => attrs.required === '' || !!attrs.required)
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
    __static-selector="RadioGroup"
  >
    <InputsGroupFieldset role="radiogroup" :invalid="!!error" :required="isRequired">
      <slot />
    </InputsGroupFieldset>
  </InputWrapper>
</template>
