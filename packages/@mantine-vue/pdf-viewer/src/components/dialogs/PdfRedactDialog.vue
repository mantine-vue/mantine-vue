<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { Button, Checkbox, Group, SimpleGrid, Text, TextInput } from '@mantine-vue/core'
import type { PdfSensitiveMatch } from '../../composables/create-security'
import { SENSITIVE_KINDS, type PdfSensitiveKind } from '../../core/detect'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfRedactDialog' })

const emit = defineEmits<{ close: [] }>()
const { controller, labels, getStyles, config, ui } = usePdfContext()
const { security, search } = controller
const query = ref('')
const kinds = ref<PdfSensitiveKind[]>([])
const overlay = ref('')
const found = shallowRef<PdfSensitiveMatch[] | null>(null)
const ignored = ref(new Set<number>())
const isBusy = ref(false)

const chosen = computed(() => (found.value ?? []).filter((_, index) => !ignored.value.has(index)))

async function find() {
  isBusy.value = true
  ignored.value = new Set()

  await controller.attempt(async () => {
    const matches: PdfSensitiveMatch[] = []

    if (query.value.trim()) {
      const texts = await search.run(query.value, { activate: false })

      matches.push(...texts.map((match) => ({ ...match, kind: 'text' })))
    }

    if (kinds.value.length > 0 || config.value.detector) {
      matches.push(
        ...(await security.findSensitive({ kinds: kinds.value, detect: config.value.detector })),
      )
    }

    found.value = matches
  })
  isBusy.value = false
}

function toggle(index: number, isIncluded: boolean) {
  const next = new Set(ignored.value)

  if (isIncluded) {
    next.delete(index)
  } else {
    next.add(index)
  }

  ignored.value = next
}

async function mark() {
  isBusy.value = true

  const added = await controller.attempt(() =>
    security.markRanges(chosen.value, { overlayText: overlay.value || undefined }),
  )

  isBusy.value = false

  if (added) {
    search.clear()
    ui.notify(labels.value.redactMarked(added.length), 'success')
    emit('close')
  }
}

const getPage = (pageId: string) => (controller.core.pageIndexes.value.get(pageId) ?? 0) + 1
</script>

<template>
  <form @submit.prevent="find">
    <TextInput v-model="query" :label="labels.redactSearch" dir="auto" />
    <Checkbox.Group v-model="kinds as string[]" mt="md" :label="labels.redactKinds">
      <SimpleGrid :cols="2" spacing="xs" mt="xs">
        <Checkbox
          v-for="kind in SENSITIVE_KINDS"
          :key="kind"
          size="sm"
          :value="kind"
          :label="labels.sensitiveKinds[kind]"
        />
      </SimpleGrid>
    </Checkbox.Group>
    <Button
      type="submit"
      variant="default"
      mt="md"
      :loading="isBusy"
      :disabled="!query.trim() && kinds.length === 0 && !config.detector"
    >
      {{ labels.redactFind }}
    </Button>
  </form>
  <template v-if="found">
    <Text size="sm" mt="md" role="status">{{ labels.matchCount(found.length) }}</Text>
    <template v-if="found.length > 0">
      <div v-bind="getStyles('results')">
        <Checkbox
          v-for="(match, index) in found.slice(0, 500)"
          :key="index"
          size="xs"
          :model-value="!ignored.has(index)"
          :label="`${match.text} (${labels.page(String(getPage(match.pageId)))})`"
          @update:checked="toggle(index, $event)"
        />
      </div>
      <Text size="xs" mt="xs">{{ labels.redactHint }}</Text>
      <TextInput v-model="overlay" mt="sm" :label="labels.redactOverlay" />
    </template>
  </template>
  <Group justify="flex-end" mt="lg" gap="xs">
    <Button variant="default" @click="emit('close')">{{ labels.cancel }}</Button>
    <Button
      v-if="found?.length"
      color="red"
      :disabled="chosen.length === 0 || isBusy"
      @click="mark"
    >
      {{ labels.redactMark(chosen.length) }}
    </Button>
  </Group>
</template>
