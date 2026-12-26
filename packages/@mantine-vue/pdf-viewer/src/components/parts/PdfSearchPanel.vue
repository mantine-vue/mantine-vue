<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Checkbox, Group, Loader, TextInput, UnstyledButton } from '@mantine-vue/core'
import type { PdfSearchOptions } from '../../types'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfButton from './PdfButton.vue'

defineOptions({ name: 'PdfSearchPanel' })

const { controller, labels, getStyles, ui, compact } = usePdfContext()
const { search, view } = controller
const root = ref<HTMLElement | null>(null)
const showOptions = ref(false)
const query = ref(search.query.value)

/** Results that are in the page. More are added when the end of the list is reached. */
const limit = ref(100)
let timer: ReturnType<typeof setTimeout> | undefined

const run = (options: PdfSearchOptions = {}) => {
  clearTimeout(timer)
  limit.value = 100

  return controller.attempt(async () => {
    if (query.value.trim()) {
      await search.run(query.value, {
        ...search.options.value,
        ...options,
        from: view.pageIndex.value,
      })
    } else {
      search.clear()
      search.options.value = { ...search.options.value, ...options }
    }
  })
}

onMounted(() => void nextTick(() => root.value?.querySelector('input')?.select()))
onBeforeUnmount(() => clearTimeout(timer))
watch(search.query, (value) => {
  if (value && value !== query.value.trim()) {
    query.value = value
  }
})
watch(search.activeIndex, async (index) => {
  if (index >= limit.value) {
    limit.value = index + 50
  }

  await nextTick()
  root.value?.querySelector(`[data-match="${index}"]`)?.scrollIntoView({ block: 'nearest' })
})
watch(search.status, (status) => {
  if (status === 'done') {
    ui.announce(labels.value.matchCount(search.matches.value.length))
  }
})

function handleInput() {
  clearTimeout(timer)
  timer = setTimeout(() => void run(), 300)
}

function handleEnter(event: KeyboardEvent) {
  if (query.value.trim() !== search.query.value.trim() || search.status.value === 'idle') {
    void run()
  } else if (event.shiftKey) {
    search.previous()
  } else {
    search.next()
  }
}

const groups = computed(() => {
  const result: {
    pageIndex: number
    items: { index: number; match: (typeof search.matches.value)[number] }[]
  }[] = []

  search.matches.value.slice(0, limit.value).forEach((match, index) => {
    const last = result.at(-1)

    if (last?.pageIndex === match.pageIndex) {
      last.items.push({ index, match })
    } else {
      result.push({ pageIndex: match.pageIndex, items: [{ index, match }] })
    }
  })

  return result
})

function handleScroll(event: Event) {
  const node = event.target as HTMLElement

  if (
    node.scrollTop + node.clientHeight > node.scrollHeight - 200 &&
    limit.value < search.matches.value.length
  ) {
    limit.value += 100
  }
}

const OPTIONS = ['caseSensitive', 'wholeWord', 'regex'] as const
const status = computed(() =>
  search.status.value === 'invalid'
    ? labels.value.invalidSearch
    : search.status.value === 'searching'
      ? labels.value.searching
      : search.status.value === 'done'
        ? search.matches.value.length > 0
          ? labels.value.matchPosition(search.activeIndex.value + 1, search.matches.value.length)
          : labels.value.matchCount(0)
        : '',
)
</script>

<template>
  <div ref="root" v-bind="getStyles('panelFill')">
    <div v-bind="getStyles('panelForm')" role="search">
      <TextInput
        v-model="query"
        size="sm"
        type="search"
        :placeholder="labels.searchPlaceholder"
        :aria-label="labels.search"
        dir="auto"
        @input="handleInput"
        @keydown.enter.prevent="handleEnter"
        @keydown.esc.stop.prevent="ui.panel.value = null"
      >
        <template #leftSection><PdfActionIcon icon="search" :size="16" /></template>
      </TextInput>
      <Group v-if="!compact || showOptions" gap="sm" mt="xs">
        <Checkbox
          v-for="option in OPTIONS"
          :key="option"
          size="xs"
          :label="labels[option]"
          :checked="!!search.options.value[option]"
          @update:checked="run({ [option]: $event })"
        />
      </Group>
      <div v-bind="getStyles('searchStatus')">
        <Loader v-if="search.status.value === 'searching'" size="xs" />
        <span>{{ status }}</span>
        <PdfButton
          v-if="compact"
          icon="sliders"
          :label="labels.searchOptions"
          :active="showOptions"
          @click="showOptions = !showOptions"
        />
        <PdfButton
          icon="chevronUp"
          :label="labels.previousMatch"
          :size="28"
          :disabled="search.matches.value.length === 0"
          @click="search.previous()"
        />
        <PdfButton
          icon="chevronDown"
          :label="labels.nextMatch"
          :size="28"
          :disabled="search.matches.value.length === 0"
          @click="search.next()"
        />
      </div>
    </div>
    <div v-bind="getStyles('panelBody')" @scroll.passive="handleScroll">
      <section v-for="group in groups" :key="group.pageIndex">
        <h3 v-bind="getStyles('groupTitle')">
          {{
            labels.page(
              controller.pageList.value[group.pageIndex]?.label ?? String(group.pageIndex + 1),
            )
          }}
        </h3>
        <UnstyledButton
          v-for="{ index, match } in group.items"
          :key="match.id"
          v-bind="getStyles('searchResult')"
          dir="auto"
          :data-match="index"
          :data-active="search.activeIndex.value === index || undefined"
          :aria-current="search.activeIndex.value === index || undefined"
          @click="search.activate(index)"
        >
          {{ match.before }}<mark>{{ match.text }}</mark
          >{{ match.after }}
        </UnstyledButton>
      </section>
    </div>
  </div>
</template>
