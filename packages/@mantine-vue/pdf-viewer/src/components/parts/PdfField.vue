<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatDateText, getFieldText, parseDateText } from '../../core/form-logic'
import { LINE_HEIGHT } from '../../core/scene'
import { usePdfContext } from '../../PdfViewer.context'
import type { PdfFieldValue, PdfFieldWidget, PdfFormField } from '../../types'
import PdfActionIcon from './PdfActionIcon.vue'

defineOptions({ name: 'PdfField' })

const props = defineProps<{
  field: PdfFormField
  widget: PdfFieldWidget

  /** Pixels for each point. */
  scale: number
  tabIndex?: number
  inPanel?: boolean
}>()

const { controller, labels, ui, getStyles } = usePdfContext()
const { forms } = controller
const isFocused = ref(false)
const picker = ref<HTMLInputElement | null>(null)

const widgetId = computed(() =>
  props.inPanel ? ui.radioGroup + '-panel-' + props.widget.id : props.widget.id,
)
const value = computed(() => forms.values.value[props.field.name] ?? null)
const disabled = computed(() => !forms.canFill(props.field))
const problem = computed(() =>
  forms.touched.value.has(props.field.name)
    ? forms.problems.value.get(props.field.name)
    : undefined,
)
const message = computed(() =>
  problem.value
    ? problem.value !== 'required' && props.field.validation?.message
      ? props.field.validation.message
      : labels.value.problems[problem.value]
    : undefined,
)
const label = computed(() => props.field.label || props.field.name)

/** The formatted value, or the plain one while it is edited. */
const text = computed(() =>
  isFocused.value ? String(value.value ?? '') : getFieldText(props.field, value.value),
)
const isMultiline = computed(() => props.field.type === 'text' && !!props.field.multiline)
const fontSize = computed(() => {
  const { style, type } = props.field
  const { height } = props.widget.rect
  const size =
    style.fontSize ||
    (isMultiline.value || type === 'listbox'
      ? Math.min(12, height * 0.7)
      : Math.min(12, Math.max(4, (height - 4) / LINE_HEIGHT)))

  return size * props.scale
})

const style = computed(() => {
  const { style: own, type } = props.field
  const { width, height } = props.widget.rect
  if (props.inPanel) return {}
  const border = own.borderColor ? own.borderWidth * props.scale : 0

  return {
    fontSize: `${fontSize.value}px`,
    color: own.color,
    textAlign: own.align,
    padding: `0 ${2 * props.scale}px`,
    background: own.background ?? undefined,
    border: border ? `${border}px solid ${own.borderColor}` : undefined,
    borderRadius: type === 'radio' ? '50%' : undefined,
    ...(props.field.comb && props.field.maxLength
      ? {
          fontFamily: 'monospace',
          letterSpacing: `calc(${(width * props.scale) / props.field.maxLength}px - 1ch)`,
          paddingInlineStart: `calc(${(width * props.scale) / props.field.maxLength / 2}px - 0.5ch)`,
        }
      : undefined),
    ...(type === 'checkbox' || type === 'radio'
      ? { fontSize: `${Math.min(width, height) * props.scale}px` }
      : undefined),
  }
})

const attributes = computed(() => ({
  ...getStyles('field', { style: style.value }),
  id: props.inPanel ? widgetId.value : undefined,
  'aria-label': label.value,
  'aria-required':
    (props.field.required && !['button', 'signature'].includes(props.field.type)) || undefined,
  'aria-invalid': problem.value ? true : undefined,
  'aria-describedby': message.value ? `${widgetId.value}-error` : undefined,
  title: message.value ?? (props.field.label || undefined),
  tabindex: props.tabIndex,
  'data-type': props.field.type,
  'data-required': props.field.required || undefined,
}))

const set = (next: PdfFieldValue) => {
  void controller.attempt(() => forms.setValue(props.field.name, next))
}

function finish() {
  isFocused.value = false

  const current = String(value.value ?? '')

  // Dates are stored in the format of the field, however they were typed.
  if (props.field.type === 'date' && current) {
    const iso = parseDateText(current, props.field.format?.pattern)
    const formatted = iso && formatDateText(iso, props.field.format?.pattern)

    if (formatted && formatted !== current) {
      set(formatted)
    }
  }
}

const iso = computed(() =>
  props.field.type === 'date' && value.value
    ? (parseDateText(String(value.value), props.field.format?.pattern) ?? '')
    : '',
)

function openPicker() {
  try {
    picker.value?.showPicker()
  } catch {
    picker.value?.focus()
  }
}

const isSigned = computed(() => props.field.type === 'signature' && forms.isSigned(props.field))

function sign() {
  if (props.field.signed) {
    ui.sidebar.value = 'signatures'
    return
  }

  ui.signingField.value = props.field.name
  ui.dialog.value = 'signature'
}

const options = computed(() => props.field.options ?? [])
const isUnknown = computed(
  () => !!value.value && !options.value.some((option) => option.value === value.value),
)
</script>

<template>
  <textarea
    v-if="isMultiline"
    v-bind="attributes"
    :value="String(value ?? '')"
    :readonly="disabled"
    :maxlength="props.field.maxLength || undefined"
    dir="auto"
    @input="set(($event.target as HTMLTextAreaElement).value)"
  />

  <template v-else-if="['text', 'number', 'date'].includes(props.field.type)">
    <input
      v-bind="attributes"
      :type="props.field.password ? 'password' : 'text'"
      :inputmode="props.field.type === 'number' ? 'decimal' : undefined"
      :value="text"
      :readonly="disabled"
      :maxlength="props.field.maxLength || undefined"
      :placeholder="props.field.type === 'date' ? props.field.format?.pattern : undefined"
      autocomplete="off"
      dir="auto"
      @focus="isFocused = true"
      @blur="finish"
      @input="set(($event.target as HTMLInputElement).value)"
    />
    <template v-if="props.field.type === 'date' && !disabled">
      <button
        v-bind="getStyles('fieldButton')"
        type="button"
        tabindex="-1"
        :aria-label="labels.fieldTypes.date"
        @click="openPicker"
      >
        <PdfActionIcon
          icon="calendar"
          :size="Math.min(18, props.widget.rect.height * props.scale * 0.7)"
        />
      </button>
      <input
        ref="picker"
        type="date"
        :value="iso"
        tabindex="-1"
        aria-hidden="true"
        data-date-picker
        @input="
          set(
            formatDateText(($event.target as HTMLInputElement).value, props.field.format?.pattern),
          )
        "
      />
    </template>
  </template>

  <input
    v-else-if="props.field.type === 'checkbox'"
    v-bind="attributes"
    type="checkbox"
    :checked="value === true"
    :disabled="disabled"
    @change="set(($event.target as HTMLInputElement).checked)"
  />

  <input
    v-else-if="props.field.type === 'radio'"
    v-bind="attributes"
    type="radio"
    :name="`${ui.radioGroup}-${props.inPanel ? 'panel-' : ''}${props.field.name}`"
    :aria-label="`${label}: ${props.widget.value}`"
    :checked="value === props.widget.value"
    :disabled="disabled"
    @change="set(props.widget.value ?? null)"
  />

  <template v-else-if="props.field.type === 'dropdown' && props.field.editable">
    <input
      v-bind="attributes"
      type="text"
      :value="text"
      :list="`${widgetId}-options`"
      :readonly="disabled"
      autocomplete="off"
      dir="auto"
      @focus="isFocused = true"
      @blur="isFocused = false"
      @input="set(($event.target as HTMLInputElement).value)"
    />
    <datalist :id="`${widgetId}-options`">
      <option v-for="option in options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </datalist>
  </template>

  <select
    v-else-if="props.field.type === 'dropdown' || props.field.type === 'listbox'"
    v-bind="attributes"
    :multiple="props.field.type === 'listbox' && props.field.multiple"
    :size="props.field.type === 'listbox' ? Math.max(2, options.length) : undefined"
    :disabled="disabled"
    @change="
      set(
        props.field.type === 'listbox'
          ? [...($event.target as HTMLSelectElement).selectedOptions].map((option) => option.value)
          : ($event.target as HTMLSelectElement).value || null,
      )
    "
  >
    <option v-if="props.field.type === 'dropdown'" value="" :selected="!value" />
    <option v-if="props.field.type === 'dropdown' && isUnknown" :value="String(value)" selected>
      {{ value }}
    </option>
    <option
      v-for="option in options"
      :key="option.value"
      :value="option.value"
      :selected="Array.isArray(value) ? value.includes(option.value) : value === option.value"
    >
      {{ option.label }}
    </option>
  </select>

  <button
    v-else-if="props.field.type === 'signature'"
    v-bind="attributes"
    type="button"
    :disabled="
      (!props.field.signed && isSigned) || (!props.field.signed && !controller.can('sign'))
    "
    :data-signed="isSigned || undefined"
    @click="sign"
  >
    <span v-if="!isSigned">{{ labels.signHere }}</span>
    <span v-else-if="props.inPanel">{{ label }}</span>
  </button>

  <button
    v-else
    v-bind="attributes"
    type="button"
    @click="controller.core.events.emit('fieldClick', { name: props.field.name })"
  >
    {{ props.field.label ?? props.field.name }}
  </button>

  <button
    v-if="isSigned && !props.field.signed && controller.can('sign')"
    v-bind="getStyles('fieldButton')"
    type="button"
    :aria-label="labels.clearSignature"
    :title="labels.clearSignature"
    @click="controller.attempt(() => controller.signatures.clearField(props.field.name))"
  >
    <PdfActionIcon icon="x" :size="14" />
  </button>
  <span v-if="message" :id="`${widgetId}-error`" v-bind="getStyles('fieldError')" role="alert">
    {{ message }}
  </span>
</template>
