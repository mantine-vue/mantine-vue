<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { Button, Group, Mentions, Textarea, type MentionsChangePayload } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfCommentInput' })

const props = withDefaults(
  defineProps<{
    initial?: string
    label: string
    placeholder?: string
    submitLabel: string
    autofocus?: boolean
    cancellable?: boolean

    /** Whether the text may be empty. */
    clearable?: boolean
  }>(),
  { initial: '', placeholder: undefined, autofocus: false, cancellable: false, clearable: false },
)

const emit = defineEmits<{ submit: [text: string, mentions: string[]]; cancel: [] }>()

const { config, labels } = usePdfContext()
const root = ref<HTMLElement | null>(null)
const markup = ref(props.initial)
const text = ref(props.initial)
const mentions = ref<string[]>([])
const users = computed(() => config.value.users.map(({ id, name }) => ({ id, display: name })))

onMounted(() => {
  if (props.autofocus) {
    void nextTick(() => root.value?.querySelector('textarea')?.focus())
  }
})

function handleChange(payload: MentionsChangePayload) {
  text.value = payload.plainTextValue
  mentions.value = [...new Set(payload.mentions.map(({ id }) => id))]
}

function submit() {
  const value = text.value.trim()

  if (value || props.clearable) {
    emit('submit', value, mentions.value)
    text.value = ''
    markup.value = ''
    mentions.value = []
  }
}

function handleKeydown(event: KeyboardEvent) {
  event.stopPropagation()

  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    submit()
  } else if (event.key === 'Escape' && props.cancellable && !event.defaultPrevented) {
    event.preventDefault()
    emit('cancel')
  }
}
</script>

<template>
  <div ref="root" @keydown="handleKeydown">
    <Mentions
      v-if="users.length > 0"
      v-model="markup"
      size="xs"
      :min-rows="1"
      :max-rows="6"
      :aria-label="props.label"
      :placeholder="props.placeholder"
      @change="handleChange"
    >
      <Mentions.Mention trigger="@" :data="users" with-trigger />
    </Mentions>
    <Textarea
      v-else
      v-model="text"
      size="xs"
      autosize
      :min-rows="1"
      :max-rows="6"
      :aria-label="props.label"
      :placeholder="props.placeholder"
      dir="auto"
    />
    <Group v-if="text.trim() || props.cancellable" gap="xs" mt="xs" justify="flex-end">
      <Button v-if="props.cancellable" size="compact-xs" variant="default" @click="emit('cancel')">
        {{ labels.cancel }}
      </Button>
      <Button size="compact-xs" :disabled="!text.trim() && !props.clearable" @click="submit">
        {{ props.submitLabel }}
      </Button>
    </Group>
  </div>
</template>
