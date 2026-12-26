<script setup lang="ts">
import { computed } from 'vue'
import { usePdfContext } from '../../PdfViewer.context'
import type { PdfPage, PdfRect } from '../../types'
import PdfField from './PdfField.vue'

defineOptions({ name: 'PdfFormLayer' })

const props = defineProps<{
  page: PdfPage
  scale: number
  layerStyle: Record<string, string>
  toStyle: (rect: PdfRect) => Record<string, string>
}>()

const { controller, ui, tools, labels, getStyles, config, compact, slots } = usePdfContext()
const { forms } = controller

const isDesigning = computed(() => ui.mode.value === 'forms' && controller.can('designForms'))

/** In the order of the tab key, since it follows the order of the elements. */
const items = computed(() =>
  forms.ordered.value.flatMap((field) =>
    isDesigning.value || forms.isVisible(field)
      ? field.widgets.flatMap((widget) =>
          widget.pageId === props.page.id
            ? [
                {
                  field,
                  widget,
                  style: {
                    ...props.toStyle(widget.rect),
                    transform: widget.rotation ? `rotate(${-widget.rotation}deg)` : undefined,
                  },
                },
              ]
            : [],
        )
      : [],
  ),
)

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

const start = (event: PointerEvent, fieldId: string, widgetId: string, handle: string | null) => {
  if (event.button === 0 && ui.tool.value === 'select') {
    tools.startField(
      event,
      fieldId,
      widgetId,
      handle,
      (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-page-id]')!,
    )
  }
}

function select(id: string) {
  forms.select(id)
  ui.panel.value = 'properties'
}
</script>

<template>
  <div
    v-if="items.length > 0"
    v-bind="getStyles('overlay')"
    :style="props.layerStyle"
    :data-designing="isDesigning || undefined"
    :inert="
      compact &&
      !slots.panel &&
      ui.mode.value === 'view' &&
      controller.can('fillForms') &&
      (ui.panel.value === 'fields' ||
        (config.sections.tools && controller.view.zoomFactor.value < 1))
    "
    data-forms
  >
    <template v-for="{ field, widget, style } in items" :key="widget.id">
      <div
        v-if="isDesigning"
        v-bind="getStyles('designField', { style })"
        role="button"
        tabindex="0"
        :aria-label="`${labels.fieldTypes[field.type]}: ${field.name}`"
        :aria-pressed="forms.selection.value.has(field.id)"
        :data-selected="forms.selection.value.has(field.id) || undefined"
        :data-type="field.type"
        :data-field="field.name"
        data-interactive
        @pointerdown="start($event, field.id, widget.id, null)"
        @dblclick="select(field.id)"
        @keydown.enter.prevent.stop="select(field.id)"
        @keydown.space.prevent.stop="forms.select(field.id, { toggle: $event.shiftKey })"
      >
        <span
          >{{ field.type === 'radio' ? widget.value : field.name
          }}{{ field.required ? ' *' : '' }}</span
        >
        <template v-if="forms.selection.value.has(field.id) && forms.selection.value.size === 1">
          <span
            v-for="handle in HANDLES"
            :key="handle"
            v-bind="getStyles('handle')"
            :data-handle="handle"
            data-interactive
            @pointerdown="start($event, field.id, widget.id, handle)"
          />
        </template>
      </div>
      <div
        v-else
        v-bind="getStyles('fieldBox', { style })"
        :data-field="field.name"
        data-interactive
      >
        <PdfField :field="field" :widget="widget" :scale="props.scale" />
      </div>
    </template>
  </div>
</template>
