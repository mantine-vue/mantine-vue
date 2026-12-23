<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { Button, CloseButton, Menu, ActionIcon, Textarea } from '@mantine-vue/core'
import { useKanbanContext } from '../../Kanban.context'
import type { KanbanCardTemplate } from '../../types'
import KanbanActionIcon from './KanbanActionIcon.vue'

defineOptions({ name: 'KanbanComposer' })

const props = defineProps<{
  columnId: string

  laneId: string
}>()

const { controller, labels, ui, getStyles } = useKanbanContext()

const title = ref('')
const wrapper = ref<HTMLElement | null>(null)
const saving = ref(false)

const templates = computed(() => controller.templates.value)

const focus = () =>
  nextTick(() => {
    const input = wrapper.value?.querySelector('textarea')

    input?.focus()
    wrapper.value?.scrollIntoView?.({ block: 'nearest' })
  })

onMounted(focus)

function close() {
  ui.composer.value = null
}

async function add(template?: KanbanCardTemplate<any>) {
  const values = typeof template?.card === 'function' ? template.card() : template?.card
  const text = title.value.trim() || values?.title || (template ? template.label : '')

  if (text === '' || saving.value) {
    return
  }

  saving.value = true

  const { ok } = await controller.addCard(
    { ...values, title: text, columnId: props.columnId },
    { columnId: props.columnId, swimlaneId: props.laneId },
  )

  saving.value = false

  // What was typed stays when the card was rejected. Otherwise the field is ready for the next one.
  if (ok) {
    title.value = ''
  }

  await focus()
}

function onKeydown(event: KeyboardEvent) {
  event.stopPropagation()

  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    void add()
  } else if (event.key === 'Escape') {
    event.preventDefault()
    close()
  }
}

function onFocusout(event: FocusEvent) {
  const next = event.relatedTarget as Node | null

  // A dropdown renders outside of the form.
  if (next && !wrapper.value?.contains(next) && title.value.trim() === '' && !saving.value) {
    const isDropdown = !!(next as Element).closest?.('[role="menu"]')

    if (!isDropdown) {
      close()
    }
  }
}
</script>

<template>
  <div
    ref="wrapper"
    v-bind="getStyles('composer')"
    data-kanban-no-drag
    @keydown="onKeydown"
    @focusout="onFocusout"
  >
    <Textarea
      v-model="title"
      size="sm"
      autosize
      :min-rows="2"
      :aria-label="labels.fields.title"
      :placeholder="labels.cardTitlePlaceholder"
    />
    <div v-bind="getStyles('composerActions')">
      <Button size="compact-sm" :disabled="title.trim() === ''" :loading="saving" @click="add()">
        {{ labels.create }}
      </Button>
      <CloseButton size="sm" :aria-label="labels.cancel" @click="close" />
      <Menu
        :with-initial-focus-placeholder="false"
        v-if="templates.length > 0"
        position="bottom-end"
        shadow="md"
      >
        <Menu.Target>
          <ActionIcon
            variant="subtle"
            color="gray"
            style="margin-inline-start: auto"
            :aria-label="labels.fromTemplate"
          >
            <KanbanActionIcon icon="template" />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Label>{{ labels.fromTemplate }}</Menu.Label>
          <Menu.Item v-for="template in templates" :key="template.id" @click="add(template)">
            {{ template.label }}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </div>
  </div>
</template>
