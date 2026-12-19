<script setup lang="ts">
import { computed, ref, useAttrs, watch } from 'vue'
import { useUncontrolled } from '@mantine-vue/hooks'
import { padTime } from '../../utils'
import type { SpinInputEmits, SpinInputProps } from '../../types'

defineOptions({ name: 'SpinInput', inheritAttrs: false })
const props = withDefaults(defineProps<SpinInputProps>(), {
  modelValue: undefined,
  defaultValue: undefined,
  step: 1,
  allowTemporaryZero: false,
  placeholder: '--',
  disableAutoAdvance: false,
  disabled: false,
  readOnly: false,
})
const emit = defineEmits<
  SpinInputEmits & {
    'update:modelValue': [value: number | null]
    change: [value: number | null]
  }
>()
const attrs = useAttrs()
const inputRef = ref<HTMLInputElement | null>(null)
let emittedValue: number | null | undefined
const [value, setValue] = useUncontrolled<number | null>({
  value: computed(() => props.modelValue),
  defaultValue: props.defaultValue,
  finalValue: null,
  onChange: (next) => {
    emittedValue = next
    emit('update:modelValue', next)
    emit('change', next)
  },
})

watch(
  () => props.modelValue,
  (next) => {
    const externalChange = next !== emittedValue
    emittedValue = undefined
    if (externalChange && document.activeElement === inputRef.value) inputRef.value?.select()
  },
  { flush: 'post' },
)
const formatValue = (next: number) => (props.padValue || padTime)(next)
const finiteMax = () => Number.isFinite(props.max)
const typingMax = () => props.typingMax ?? props.max
const maxDigit = () => (Number.isFinite(typingMax()) ? Number(typingMax().toFixed(0)[0]) : Infinity)
const arrowsMax = () => props.max + 1 - props.step
function change(event: Event) {
  if (props.readOnly) return
  const input = event.currentTarget as HTMLInputElement
  const raw = input.value
  const digits = raw.replace(/\D/g, '')
  if (!digits) {
    input.value = value.value === null ? '' : formatValue(value.value)
    return
  }
  let parsed = 0
  for (const character of digits) {
    const digit = Number(character)
    const next = parsed * 10 + digit
    parsed = Number.isFinite(typingMax()) && next > typingMax() ? digit : next
  }
  const clamped =
    props.allowTemporaryZero && parsed === 0 && props.min > 0
      ? 0
      : Number.isFinite(typingMax())
        ? Math.min(Math.max(parsed, props.min), typingMax())
        : Math.max(parsed, props.min)
  setValue(clamped)
  input.value = formatValue(clamped)
  if (props.maxDigits && digits.length >= props.maxDigits) emit('next-input')
  else if (!props.disableAutoAdvance && (clamped > maxDigit() || raw.startsWith('00')))
    emit('next-input')
}
function keydown(event: KeyboardEvent) {
  if (props.readOnly) return
  const target = event.currentTarget as HTMLInputElement
  const isEntireValueSelected =
    target.value.length > 0 &&
    target.selectionStart === 0 &&
    target.selectionEnd === target.value.length

  // Typing the displayed separator completes the field and moves to the next one.
  if (
    event.key.length === 1 &&
    event.key === props.separator &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.isComposing
  ) {
    event.preventDefault()
    if (value.value !== null && !isEntireValueSelected) emit('next-input')
    return
  }

  if (
    !event.isComposing &&
    event.key.length === 1 &&
    !/^\d$/.test(event.key) &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey
  ) {
    event.preventDefault()
    return
  }
  if ((event.key === '0' || event.key === 'Num0') && value.value === 0 && !isEntireValueSelected) {
    event.preventDefault()
    emit('next-input')
  }
  if (event.key === 'Home') {
    event.preventDefault()
    setValue(props.min)
  }
  if (event.key === 'End') {
    event.preventDefault()
    if (finiteMax()) setValue(props.max)
  }
  if (event.key === 'Backspace' || event.key === 'Delete') {
    event.preventDefault()
    if (value.value !== null) setValue(null)
    else emit('previous-input')
  }
  if (event.key === 'ArrowRight') {
    event.preventDefault()
    emit('next-input')
  }
  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    emit('previous-input')
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    setValue(
      value.value === null
        ? props.min
        : finiteMax()
          ? Math.min(Math.max(value.value + props.step, props.min), arrowsMax())
          : Math.max(value.value + props.step, props.min),
    )
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    setValue(
      value.value === null
        ? finiteMax()
          ? arrowsMax()
          : props.min
        : Math.min(Math.max(value.value - props.step, props.min), arrowsMax()),
    )
  }
}
function select(event: FocusEvent | MouseEvent) {
  ;(event.target as HTMLInputElement).select()
}

/** Primary clicks focus the field without the browser moving the caret first. */
function mousedown(event: MouseEvent) {
  event.stopPropagation()
  if (event.button === 0) {
    event.preventDefault()
    ;(event.currentTarget as HTMLInputElement).focus()
  }
}
</script>

<template>
  <input
    ref="inputRef"
    v-bind="attrs"
    type="text"
    role="spinbutton"
    :aria-valuemin="props.min"
    :aria-valuemax="finiteMax() ? props.max : undefined"
    :aria-valuenow="value === null ? 0 : value"
    :data-empty="value === null || undefined"
    inputmode="numeric"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :readonly="props.readOnly"
    :value="value === null ? '' : formatValue(value)"
    @input="change"
    @keydown="keydown"
    @focus="select"
    @click.stop="select"
    @mousedown="mousedown"
    @paste="(event) => emit('paste', event)"
  />
</template>
