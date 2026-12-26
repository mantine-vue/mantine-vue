<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Button,
  Checkbox,
  Group,
  MultiSelect,
  NumberInput,
  Select,
  Text,
  Textarea,
  TextInput,
} from '@mantine-vue/core'
import type { PdfFieldOption, PdfFieldStyle, PdfFormField } from '../../types'
import type { PdfIconName } from '../../icons/icon-paths'
import { usePdfContext } from '../../PdfViewer.context'
import PdfButton from './PdfButton.vue'
import PdfColorPopover from './PdfColorPopover.vue'

defineOptions({ name: 'PdfFieldProperties' })

const { controller, labels, getStyles, ui } = usePdfContext()
const { forms } = controller

const list = computed(() => forms.selected.value)
const field = computed(() => (list.value.length === 1 ? list.value[0]! : null))

const update = (
  changes: Partial<Omit<PdfFormField, 'style'>> & { style?: Partial<PdfFieldStyle> },
) => {
  const { value } = field

  if (value) {
    void controller.attempt(() =>
      forms.update(value.id, changes, `field:${value.id}:${Object.keys(changes).join()}`),
    )
  }
}

/* Texts that are only stored when they are complete. */

const name = ref('')
const options = ref('')

const writeOptions = (items: PdfFieldOption[] = []) =>
  items
    .map((item) => (item.value === item.label ? item.value : `${item.value} = ${item.label}`))
    .join('\n')

watch(
  () => [field.value?.id, field.value?.name, field.value?.options] as const,
  () => {
    name.value = field.value?.name ?? ''
    options.value = writeOptions(field.value?.options)
  },
  { immediate: true },
)

function saveName() {
  const next = name.value.trim()

  if (field.value && next && next !== field.value.name) {
    update({ name: next })
  }

  name.value = field.value?.name ?? ''
}

function saveOptions() {
  const next = options.value.split('\n').flatMap((line): PdfFieldOption[] => {
    const [value, ...rest] = line.split(' = ')
    const text = value!.trim()

    return text ? [{ value: text, label: rest.join(' = ').trim() || text }] : []
  })

  if (writeOptions(next) !== writeOptions(field.value?.options)) {
    update({ options: next })
  }
}

const isText = computed(() => ['text', 'number', 'date'].includes(field.value?.type ?? ''))
const hasOptions = computed(() => ['dropdown', 'listbox'].includes(field.value?.type ?? ''))
const others = computed(() => forms.ordered.value.filter(({ id }) => id !== field.value?.id))
const names = computed(() =>
  others.value.filter(({ type }) => type !== 'button').map((item) => item.name),
)
const numbers = computed(() =>
  others.value
    .filter(({ type }) => ['number', 'text', 'dropdown'].includes(type))
    .map((item) => item.name),
)

const toOptions = (texts: Record<string, string>) =>
  Object.entries(texts).map(([value, label]) => ({ value, label }))

const operation = computed(() => field.value?.calculation?.operation ?? 'none')

function setOperation(value: string | null) {
  update({
    calculation:
      !value || value === 'none'
        ? undefined
        : {
            ...field.value?.calculation,
            operation: value as NonNullable<PdfFormField['calculation']>['operation'],
          },
  })
}

const operator = computed(() => field.value?.visibleWhen?.operator ?? 'always')

function setOperator(value: string | null) {
  const target = field.value?.visibleWhen?.field ?? names.value[0]

  update({
    visibleWhen:
      !value || value === 'always' || !target
        ? undefined
        : {
            ...field.value?.visibleWhen,
            field: target,
            operator: value as NonNullable<PdfFormField['visibleWhen']>['operator'],
          },
  })
}

const toNumber = (value: string | number | bigint) =>
  value === '' || Number.isNaN(Number(value)) ? undefined : Number(value)
</script>

<template>
  <div v-bind="getStyles('panelBody')">
    <p v-if="list.length === 0" v-bind="getStyles('empty')">{{ labels.nothingSelected }}</p>
    <template v-else-if="!field">
      <Text size="sm" fw="600" mb="sm">{{ labels.selectedCount(list.length) }}</Text>
      <Button
        size="compact-sm"
        color="red"
        variant="light"
        @click="controller.attempt(() => forms.remove(forms.selection.value))"
      >
        {{ labels.delete }}
      </Button>
    </template>
    <template v-else>
      <Group justify="space-between" mb="xs">
        <Text size="sm" fw="600">{{ labels.fieldTypes[field.type] }}</Text>
        <Group gap="0">
          <PdfButton
            icon="copy"
            :label="labels.duplicate"
            :size="28"
            @click="controller.attempt(() => forms.duplicate())"
          />
          <PdfButton
            icon="trash"
            color="red"
            :label="labels.delete"
            :size="28"
            @click="controller.attempt(() => forms.remove([field!.id]))"
          />
        </Group>
      </Group>
      <div v-bind="getStyles('form')">
        <TextInput
          v-model="name"
          size="xs"
          :label="labels.fieldName"
          @blur="saveName"
          @keydown.enter="saveName"
        />
        <TextInput
          size="xs"
          :label="labels.fieldLabel"
          :model-value="field.label ?? ''"
          @update:model-value="update({ label: $event || undefined })"
        />
        <Group gap="md">
          <Checkbox
            v-if="field.type !== 'button'"
            size="xs"
            :label="labels.fieldRequired"
            :model-value="!!field.required"
            @update:checked="update({ required: $event })"
          />
          <Checkbox
            size="xs"
            :label="labels.fieldReadOnly"
            :model-value="!!field.readOnly"
            @update:checked="update({ readOnly: $event })"
          />
          <Checkbox
            v-if="field.type === 'text'"
            size="xs"
            :label="labels.fieldMultiline"
            :model-value="!!field.multiline"
            @update:checked="update({ multiline: $event, comb: $event ? false : field!.comb })"
          />
          <Checkbox
            v-if="field.type === 'text' && field.maxLength && !field.multiline"
            size="xs"
            :label="labels.fieldComb"
            :model-value="!!field.comb"
            @update:checked="update({ comb: $event })"
          />
          <Checkbox
            v-if="field.type === 'listbox'"
            size="xs"
            :label="labels.fieldMultiple"
            :model-value="!!field.multiple"
            @update:checked="update({ multiple: $event })"
          />
          <Checkbox
            v-if="field.type === 'dropdown'"
            size="xs"
            :label="labels.fieldEditable"
            :model-value="!!field.editable"
            @update:checked="update({ editable: $event })"
          />
        </Group>

        <Textarea
          v-if="hasOptions"
          v-model="options"
          size="xs"
          autosize
          :min-rows="2"
          :max-rows="8"
          :label="labels.fieldOptions"
          @blur="saveOptions"
        />
        <Button
          v-if="field.type === 'radio'"
          size="compact-xs"
          variant="default"
          @click="controller.attempt(() => forms.addOption(field!.id))"
        >
          {{ labels.fieldAddOption }}
        </Button>
        <TextInput
          v-if="isText"
          size="xs"
          :label="labels.fieldDefault"
          :model-value="String(field.defaultValue ?? '')"
          @update:model-value="update({ defaultValue: $event || undefined })"
        />
        <TextInput
          v-if="field.type === 'date'"
          size="xs"
          :label="labels.fieldDatePattern"
          :model-value="field.format?.pattern ?? 'yyyy-mm-dd'"
          @update:model-value="$event && update({ format: { kind: 'date', pattern: $event } })"
        />
        <Group v-if="field.type === 'number'" gap="xs" grow>
          <NumberInput
            size="xs"
            :label="labels.fieldDecimals"
            :min="0"
            :max="6"
            :model-value="field.format?.decimals ?? ''"
            @update:model-value="
              update({
                format: {
                  ...field!.format,
                  kind: field!.format?.kind ?? 'number',
                  decimals: toNumber($event),
                },
              })
            "
          />
          <TextInput
            size="xs"
            :label="labels.fieldCurrency"
            :model-value="field.format?.currency ?? ''"
            @update:model-value="
              update({
                format: {
                  ...field!.format,
                  kind: field!.format?.kind ?? 'number',
                  currency: $event || undefined,
                },
              })
            "
          />
        </Group>
        <Group v-if="field.type === 'number'" gap="xs" grow>
          <NumberInput
            size="xs"
            :label="labels.fieldMin"
            :model-value="field.validation?.min ?? ''"
            @update:model-value="
              update({ validation: { ...field!.validation, min: toNumber($event) } })
            "
          />
          <NumberInput
            size="xs"
            :label="labels.fieldMax"
            :model-value="field.validation?.max ?? ''"
            @update:model-value="
              update({ validation: { ...field!.validation, max: toNumber($event) } })
            "
          />
        </Group>
        <template v-if="field.type === 'text'">
          <NumberInput
            size="xs"
            :label="labels.fieldMaxLength"
            :min="0"
            :model-value="field.maxLength ?? ''"
            @update:model-value="update({ maxLength: toNumber($event) || undefined })"
          />
          <TextInput
            size="xs"
            :label="labels.fieldPattern"
            :model-value="field.validation?.pattern ?? ''"
            dir="ltr"
            @update:model-value="
              update({ validation: { ...field!.validation, pattern: $event || undefined } })
            "
          />
        </template>
        <TextInput
          v-if="isText"
          size="xs"
          :label="labels.fieldMessage"
          :model-value="field.validation?.message ?? ''"
          @update:model-value="
            update({ validation: { ...field!.validation, message: $event || undefined } })
          "
        />

        <template v-if="field.type === 'number' || field.type === 'text'">
          <Select
            size="xs"
            :label="labels.fieldCalculation"
            :data="toOptions(labels.calculations)"
            :model-value="operation"
            :allow-deselect="false"
            @update:model-value="setOperation($event as string)"
          />
          <TextInput
            v-if="operation === 'expression'"
            size="xs"
            dir="ltr"
            :label="labels.fieldExpression"
            :model-value="field.calculation?.expression ?? ''"
            @update:model-value="
              update({ calculation: { ...field!.calculation!, expression: $event } })
            "
          />
          <MultiSelect
            v-else-if="operation !== 'none'"
            size="xs"
            :label="labels.fieldCalculationFields"
            :data="numbers"
            :model-value="field.calculation?.fields ?? []"
            @update:model-value="
              update({ calculation: { ...field!.calculation!, fields: $event } })
            "
          />
        </template>

        <Select
          v-if="names.length > 0"
          size="xs"
          :label="labels.fieldCondition"
          :data="toOptions(labels.operators)"
          :model-value="operator"
          :allow-deselect="false"
          @update:model-value="setOperator($event as string)"
        />
        <Group v-if="field.visibleWhen" gap="xs" grow>
          <Select
            size="xs"
            :data="names"
            :aria-label="labels.fieldCalculationFields"
            :model-value="field.visibleWhen.field"
            :allow-deselect="false"
            @update:model-value="
              update({ visibleWhen: { ...field!.visibleWhen!, field: $event as string } })
            "
          />
          <TextInput
            v-if="!['filled', 'empty'].includes(field.visibleWhen.operator)"
            size="xs"
            :aria-label="labels.fieldConditionValue"
            :placeholder="labels.fieldConditionValue"
            :model-value="field.visibleWhen.value ?? ''"
            @update:model-value="update({ visibleWhen: { ...field!.visibleWhen!, value: $event } })"
          />
        </Group>

        <TextInput
          size="xs"
          :label="labels.fieldSigner"
          :model-value="field.signer ?? ''"
          @update:model-value="update({ signer: $event || undefined })"
        />

        <template v-if="!['checkbox', 'radio'].includes(field.type)">
          <NumberInput
            size="xs"
            :label="labels.fieldTextSize"
            :min="0"
            :max="100"
            :model-value="field.style.fontSize"
            @update:model-value="update({ style: { fontSize: toNumber($event) ?? 0 } })"
          />
          <div v-bind="getStyles('toolGroup')">
            <PdfButton
              v-for="(label, align) in labels.alignments"
              :key="align"
              :icon="`text${align[0]!.toUpperCase()}${align.slice(1)}` as PdfIconName"
              :label="label"
              :active="field.style.align === align"
              :size="30"
              @click="update({ style: { align } })"
            />
          </div>
        </template>
        <div v-bind="getStyles('propertyRow')">
          <span>{{ labels.color }}</span>
          <PdfColorPopover
            :label="labels.color"
            :model-value="field.style.color"
            @update:model-value="$event && update({ style: { color: $event } })"
          />
        </div>
        <div v-bind="getStyles('propertyRow')">
          <span>{{ labels.fieldBackground }}</span>
          <PdfColorPopover
            :label="labels.fieldBackground"
            :model-value="field.style.background"
            clearable
            @update:model-value="update({ style: { background: $event } })"
          />
        </div>
        <div v-bind="getStyles('propertyRow')">
          <span>{{ labels.fieldBorder }}</span>
          <PdfColorPopover
            :label="labels.fieldBorder"
            :model-value="field.style.borderColor"
            clearable
            @update:model-value="
              update({
                style: {
                  borderColor: $event,
                  borderWidth: $event ? field!.style.borderWidth || 1 : 0,
                },
              })
            "
          />
        </div>
        <Button size="compact-xs" variant="subtle" @click="ui.panel.value = 'fields'">{{
          labels.panels.fields
        }}</Button>
      </div>
    </template>
  </div>
</template>
