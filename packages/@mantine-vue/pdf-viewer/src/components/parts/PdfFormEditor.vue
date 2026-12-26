<script setup lang="ts">
import { computed } from 'vue'
import { usePdfContext } from '../../PdfViewer.context'
import PdfField from './PdfField.vue'

defineOptions({ name: 'PdfFormEditor' })

const { controller, getStyles, ui } = usePdfContext()
const { forms } = controller

// Repeated widgets share a value. Each radio option needs its own control.
const controls = computed(() =>
  forms.ordered.value.filter(forms.isVisible).flatMap((field) =>
    (field.type === 'radio' ? field.widgets : field.widgets.slice(0, 1)).map((widget) => ({
      field,
      widget,
      toggle: field.type === 'radio' || field.type === 'checkbox',
    })),
  ),
)
</script>

<template>
  <div v-bind="getStyles('panelBody')" data-form-editor>
    <div
      v-for="{ field, widget, toggle } in controls"
      :key="widget.id"
      :data-toggle="toggle || undefined"
    >
      <label :for="ui.radioGroup + '-panel-' + widget.id" dir="auto">
        {{ field.label || field.name }}{{ field.type === 'radio' ? ' · ' + widget.value : ''
        }}{{ field.required ? ' *' : '' }}
      </label>
      <div v-bind="getStyles('fieldBox')">
        <PdfField :field="field" :widget="widget" :scale="1.5" in-panel />
      </div>
    </div>
  </div>
</template>
