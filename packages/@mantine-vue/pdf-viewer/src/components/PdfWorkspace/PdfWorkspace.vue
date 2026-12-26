<script setup lang="ts">
import {
  computed,
  effectScope,
  nextTick,
  onScopeDispose,
  ref,
  shallowReactive,
  useAttrs,
  useSlots,
  watch,
  type EffectScope,
} from 'vue'
import {
  Box,
  Button,
  CloseButton,
  Group,
  Modal,
  Text,
  UnstyledButton,
  useDirection,
  useProps,
  useStyles,
  VisuallyHidden,
} from '@mantine-vue/core'
import { useId } from '@mantine-vue/hooks'
import { usePdfViewer, type PdfController } from '../../composables/use-pdf-viewer'
import { mergePdfLabels } from '../../labels'
import { PdfViewer } from '../PdfViewer'
import type {
  PdfWorkspaceDocument,
  PdfWorkspaceEmits,
  PdfWorkspaceExposed,
  PdfWorkspaceOwnProps,
  PdfWorkspaceSlots,
} from './PdfWorkspace.types'
import classes from './PdfWorkspace.module.css'

defineOptions({ name: 'PdfWorkspace', inheritAttrs: false })

const rawProps = withDefaults(defineProps<PdfWorkspaceOwnProps>(), {
  active: undefined,
  options: undefined,
  viewerProps: undefined,
  labels: undefined,
  classNames: undefined,
  styles: undefined,
  unstyled: undefined,
})

const emit = defineEmits<PdfWorkspaceEmits>()
defineSlots<PdfWorkspaceSlots>()

const slots = useSlots()
const attrs = useAttrs()
const { dir } = useDirection()
const props = useProps('PdfWorkspace', {}, rawProps)

const getStyles = useStyles({
  name: 'PdfWorkspace',
  props,
  classes,
  get className() {
    return attrs.class
  },
  get style() {
    return attrs.style as any
  },
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
})

const labels = computed(() => mergePdfLabels(props.labels))
const id = useId().value
const root = ref<HTMLElement | null>(null)

/* Every document keeps its controller while it is open, and with it all of its changes. */

const open = shallowReactive(new Map<string, { controller: PdfController; scope: EffectScope }>())

function createController(document: PdfWorkspaceDocument) {
  if (open.has(document.id)) {
    return
  }

  const scope = effectScope(true)
  const options = typeof props.options === 'function' ? props.options(document) : props.options
  const controller = scope.run(() =>
    usePdfViewer({
      isRtl: () => dir.value === 'rtl',
      ...options,
      source: document.source,
      fileName: document.name,
      password: document.password,
    }),
  )!

  open.set(document.id, { controller, scope })
}

function release(documentId: string) {
  const entry = open.get(documentId)

  if (entry) {
    open.delete(documentId)
    void entry.controller.close().finally(() => entry.scope.stop())
  }
}

/* Active document */

const ownActive = ref<string | null>(props.active ?? props.documents[0]?.id ?? null)
const activeId = computed(() => {
  const wanted = props.active === undefined ? ownActive.value : props.active

  return props.documents.some((document) => document.id === wanted)
    ? wanted
    : (props.documents[0]?.id ?? null)
})
const activeDocument = computed(() =>
  props.documents.find((document) => document.id === activeId.value),
)
const current = computed(() => {
  const document = activeDocument.value
  const entry = document && open.get(document.id)

  return entry ? { document, controller: entry.controller } : null
})

// A document is loaded when it becomes visible for the first time.
watch(activeDocument, (document) => document && createController(document), { immediate: true })

function activate(documentId: string | null) {
  ownActive.value = documentId
  emit('update:active', documentId)
}

watch(
  () => props.documents.map((document) => document.id),
  (ids) => {
    const known = new Set(ids)

    ;[...open.keys()].filter((key) => !known.has(key)).forEach(release)
  },
)
onScopeDispose(() => [...open.keys()].forEach(release))

/* Closing */

const closing = ref<string | null>(null)

function remove(documentId: string) {
  const index = props.documents.findIndex((document) => document.id === documentId)
  const rest = props.documents.filter((document) => document.id !== documentId)

  closing.value = null

  if (index !== -1 && activeId.value === documentId) {
    activate((rest[index] ?? rest[index - 1])?.id ?? null)
  }

  emit('update:documents', rest)
}

function close(documentId: string) {
  const document = props.documents.find((item) => item.id === documentId)
  const controller = open.get(documentId)?.controller

  if (!document) {
    return
  }

  if (!controller?.isDirty.value) {
    remove(documentId)
    return
  }

  let isPrevented = false

  emit('beforeClose', {
    document,
    controller,
    preventDefault: () => {
      isPrevented = true
    },
  })

  if (!isPrevented) {
    closing.value = documentId
  }
}

/* Keyboard */

// Ids of documents can contain spaces, which separate the ids of `aria-owns`.
const getTabId = (documentId: string) => `${id}-tab-${encodeURIComponent(documentId)}`

async function onTabKeydown(event: KeyboardEvent, index: number) {
  const forward = dir.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  const backward = dir.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
  const { length } = props.documents
  const next =
    event.key === forward
      ? (index + 1) % length
      : event.key === backward
        ? (index - 1 + length) % length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? length - 1
            : null

  if (event.key === 'Delete' && props.documents[index]!.closable !== false) {
    event.preventDefault()
    close(props.documents[index]!.id)
  } else if (next !== null) {
    event.preventDefault()
    activate(props.documents[next]!.id)
    await nextTick()
    root.value?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus()
  }
}

const setRootElement = (node: unknown) => {
  root.value = ((node as any)?.$el ?? node) as HTMLElement | null
}

/** Without the class and style, which `getStyles` adds. */
const rootAttrs = computed(() =>
  Object.fromEntries(
    Object.entries(attrs).filter(([name]) => name !== 'class' && name !== 'style'),
  ),
)

defineExpose<PdfWorkspaceExposed>({
  getController: (documentId) => open.get(documentId)?.controller,
  close,
})
</script>

<template>
  <Box v-bind="{ ...rootAttrs, ...getStyles('root') }" :ref="setRootElement">
    <div v-if="props.documents.length > 0 || slots.tabsEnd" v-bind="getStyles('tabs')">
      <!-- Owns the tabs, since the buttons that close them must not be inside of a list of tabs. -->
      <div
        v-if="props.documents.length > 0"
        role="tablist"
        :aria-label="labels.documents"
        :aria-owns="props.documents.map((document) => getTabId(document.id)).join(' ')"
      />
      <div
        v-for="(document, index) in props.documents"
        :key="document.id"
        v-bind="getStyles('tab')"
        :data-active="document.id === activeId || undefined"
      >
        <UnstyledButton
          :id="getTabId(document.id)"
          v-bind="getStyles('tabButton')"
          role="tab"
          :aria-selected="document.id === activeId"
          :aria-controls="document.id === activeId ? `${id}-panel` : undefined"
          :tabindex="document.id === activeId ? 0 : -1"
          :title="document.name"
          @click="activate(document.id)"
          @keydown="onTabKeydown($event, index)"
        >
          <span v-bind="getStyles('tabName')">{{ document.name }}</span>
          <span
            v-if="open.get(document.id)?.controller.isDirty.value"
            v-bind="getStyles('unsaved')"
          >
            <VisuallyHidden>{{ labels.unsaved }}</VisuallyHidden>
          </span>
        </UnstyledButton>
        <CloseButton
          v-if="document.closable !== false"
          size="sm"
          :aria-label="labels.closeDocument(document.name)"
          @click="close(document.id)"
        />
      </div>
      <slot name="tabsEnd" />
    </div>

    <div
      v-if="current"
      :id="`${id}-panel`"
      :key="current.document.id"
      v-bind="getStyles('content')"
      role="tabpanel"
      :aria-labelledby="getTabId(current.document.id)"
    >
      <slot :document="current.document" :controller="current.controller">
        <PdfViewer
          v-bind="props.viewerProps"
          :labels="props.labels"
          :controller="current.controller"
        />
      </slot>
    </div>
    <div v-else v-bind="getStyles('content')">
      <slot name="empty">
        <div v-bind="getStyles('empty')">{{ labels.emptyTitle }}</div>
      </slot>
    </div>

    <Modal
      :opened="closing !== null"
      :title="labels.unsaved"
      size="sm"
      centered
      :close-button-props="{ 'aria-label': labels.close }"
      @close="closing = null"
    >
      <Text size="sm">{{ labels.unsavedText }}</Text>
      <Group justify="flex-end" mt="md">
        <Button variant="default" @click="closing = null">{{ labels.cancel }}</Button>
        <Button color="red" @click="closing !== null && remove(closing)">
          {{ labels.close }}
        </Button>
      </Group>
    </Modal>
  </Box>
</template>
